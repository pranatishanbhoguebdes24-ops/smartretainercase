export const ESP32_V6_SKETCH = `/*
 * Smart Retainer Case v6 - DEMO BUILD + USB WEB SERIAL BRIDGE
 * =================================================================
 * Preserves 100% of v6 BLE, NVS, RTC accounting, and LEDC piezo logic,
 * while adding a clean USB Serial stream for your Google AI Studio app.
 */

#include <Arduino.h>
#include <Preferences.h>
#include <sys/time.h>

#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>

#include "esp_wifi.h"
#include "esp_bt.h"
#include "esp_sleep.h"
#include "driver/rtc_io.h"

#if !defined(ESP_ARDUINO_VERSION_MAJOR) || (ESP_ARDUINO_VERSION_MAJOR < 3)
  #include <BLE2902.h>
  #define NEED_BLE2902 1
  #define CORE_V3 0
#else
  #define NEED_BLE2902 0
  #define CORE_V3 1
#endif

// ============================================================
// 1. CONFIGURATION
// ============================================================
static const gpio_num_t SWITCH_PIN = GPIO_NUM_33;
static const gpio_num_t BUZZER_PIN = GPIO_NUM_25;
static const int        BATTERY_ADC_PIN = 35;
static const float      BATTERY_DIVIDER_RATIO = 2.0f;

#define RETAINER_IN_LEVEL LOW
#define LOG_ENABLED 1

// ---- USB JURY DEMO MODE ----
// 1 = Stays awake over USB so Chrome/AI Studio Web Serial never disconnects
// 0 = Normal deep-sleep battery cycling
#define USB_JURY_DEMO 1

// ---- BUZZER TYPE ----
#define BUZZER_ACTIVE 0

static const uint16_t FREQ_LOW  = 2000;
static const uint16_t FREQ_MID  = 2700;
static const uint16_t FREQ_HIGH = 3500;
static const uint8_t  BUZZER_LEDC_RES_BITS = 8;
static const uint8_t  BUZZER_LEDC_CHANNEL  = 0;

#define POWERON_BEEP 1
#define DEMO_MODE 1

#if DEMO_MODE
  static const uint32_t WINDOW_MS             = 6000;
  static const uint32_t EVENT_WINDOW_MS       = 8000;
  static const uint32_t CYCLE_SLEEP_S         = 8;
  static const uint32_t LINK_DWELL_MS         = 4000;
  static const uint32_t FIND_MAX_MS           = 60000;
  static const uint32_t REMINDER_DELAY_S      = 30;
  static const uint32_t REMINDER_MAX_BUZZ_MS  = 60000;
  static const uint32_t CHECKPOINT_S          = 20;
#else
  static const uint32_t WINDOW_MS             = 6000;
  static const uint32_t EVENT_WINDOW_MS       = 8000;
  static const uint32_t CYCLE_SLEEP_S         = 14;
  static const uint32_t LINK_DWELL_MS         = 5000;
  static const uint32_t FIND_MAX_MS           = 300000;
  static const uint32_t REMINDER_DELAY_S      = 3600;
  static const uint32_t REMINDER_MAX_BUZZ_MS  = 300000;
  static const uint32_t CHECKPOINT_S          = 600;
#endif
static const uint32_t DEBOUNCE_MS    = 40;
static const uint32_t WEAR_UPDATE_MS = 1000;
static const uint8_t  HISTORY_DAYS   = 14;

#define DEVICE_NAME          "RetainerCase"
#define SERVICE_UUID         "7a1c0001-5b6d-4a3e-9c1f-2d8e4b6a9f10"
#define CHAR_TODAY_UUID      "7a1c0002-5b6d-4a3e-9c1f-2d8e4b6a9f10"
#define CHAR_TIMESYNC_UUID   "7a1c0003-5b6d-4a3e-9c1f-2d8e4b6a9f10"
#define CHAR_HISTORY_UUID    "7a1c0004-5b6d-4a3e-9c1f-2d8e4b6a9f10"
#define CHAR_COMMAND_UUID    "7a1c0005-5b6d-4a3e-9c1f-2d8e4b6a9f10"

// ============================================================
// 2. LOGGING
// ============================================================
#if LOG_ENABLED
  #define LOG(fmt, ...) Serial.printf("[%8lu] " fmt "\\n", (unsigned long)millis(), ##__VA_ARGS__)
#else
  #define LOG(...) do {} while (0)
#endif

// ============================================================
// 3. DATA + RTC STATE
// ============================================================
enum { SLOT_WORN = 0, SLOT_IN = 1 };
enum State : uint8_t { STATE_IN = 0, STATE_OUT = 1 };

struct Record {
  uint32_t version;
  uint32_t day;
  uint32_t today[2];
  uint32_t hist[HISTORY_DAYS][2];
};
static const uint32_t REC_VERSION = 6;

RTC_DATA_ATTR static Record   rtcRec;
RTC_DATA_ATTR static bool     rtcRecValid          = false;
RTC_DATA_ATTR static bool     rtcStateValid        = false;
RTC_DATA_ATTR static uint8_t  rtcState             = STATE_IN;
RTC_DATA_ATTR static int64_t  rtcLastAccountSec    = 0;
RTC_DATA_ATTR static int64_t  rtcInsertedSec       = 0;
RTC_DATA_ATTR static int64_t  rtcLastCheckpointSec = 0;
RTC_DATA_ATTR static bool     rtcReminderDone      = false;

static int64_t nowSec() { return (int64_t)time(nullptr); }

static uint32_t windowStartMs = 0;
static uint32_t windowLenMs   = WINDOW_MS;

// ============================================================
// 4. POWER MANAGEMENT
// ============================================================
namespace Power {
void init() {
  setCpuFrequencyMhz(80);
  esp_wifi_stop();
  esp_bt_controller_mem_release(ESP_BT_MODE_CLASSIC_BT);
  analogSetPinAttenuation(BATTERY_ADC_PIN, ADC_11db);
}
}  // namespace Power

// ============================================================
// 5. DEBOUNCING
// ============================================================
class Debouncer {
 public:
  void begin(bool initial) { stable_ = raw_ = initial; rawSince_ = millis(); }
  bool update(bool raw) {
    uint32_t now = millis();
    if (raw != raw_) { raw_ = raw; rawSince_ = now; }
    if (raw_ != stable_ && (now - rawSince_) >= DEBOUNCE_MS) { stable_ = raw_; return true; }
    return false;
  }
  bool state() const { return stable_; }
 private:
  bool stable_ = false, raw_ = false;
  uint32_t rawSince_ = 0;
};

static Debouncer retainerDebounce;

static bool readInside() { return digitalRead(SWITCH_PIN) == RETAINER_IN_LEVEL; }

static bool stableRead(bool (*reader)()) {
  uint32_t start = millis(), t0 = start;
  bool v = reader();
  while (millis() - t0 < DEBOUNCE_MS && millis() - start < 500) {
    bool r = reader();
    if (r != v) { v = r; t0 = millis(); }
    delay(1);
  }
  return v;
}

// ============================================================
// 6. STORAGE
// ============================================================
namespace Storage {

static const char *NS = "retainer";

void persist() {
  Preferences p;
  if (p.begin(NS, false)) { p.putBytes("rec", &rtcRec, sizeof(rtcRec)); p.end(); }
  rtcLastCheckpointSec = nowSec();
}

void load() {
  if (rtcRecValid) return;
  memset(&rtcRec, 0, sizeof(rtcRec));
  Preferences p;
  if (p.begin(NS, false)) {
    Record tmp;
    if (p.getBytes("rec", &tmp, sizeof(tmp)) == sizeof(tmp) && tmp.version == REC_VERSION) rtcRec = tmp;
    p.end();
  }
  rtcRec.version = REC_VERSION;
  rtcRecValid = true;
  LOG("[STORE] loaded: day=%lu worn=%lu in=%lu", (unsigned long)rtcRec.day,
      (unsigned long)rtcRec.today[SLOT_WORN], (unsigned long)rtcRec.today[SLOT_IN]);
}

static bool     clockValid(int64_t s) { return s >= 1700000000LL; }
static uint32_t dayOf(int64_t s)      { return (uint32_t)(s / 86400LL); }

static void advanceTo(uint32_t newDay) {
  uint32_t n = newDay - rtcRec.day;
  uint32_t nh[HISTORY_DAYS][2];
  memset(nh, 0, sizeof(nh));
  for (uint32_t i = n; i < HISTORY_DAYS; i++) { nh[i][0] = rtcRec.hist[i - n][0]; nh[i][1] = rtcRec.hist[i - n][1]; }
  if (n - 1 < HISTORY_DAYS) { nh[n - 1][0] = rtcRec.today[0]; nh[n - 1][1] = rtcRec.today[1]; }
  memcpy(rtcRec.hist, nh, sizeof(nh));
  rtcRec.today[0] = rtcRec.today[1] = 0;
  rtcRec.day = newDay;
}

static void addToDay(uint32_t day, int slot, uint32_t sec) {
  if (rtcRec.day == 0) rtcRec.day = day;
  if (day > rtcRec.day) advanceTo(day);
  if (day == rtcRec.day) {
    rtcRec.today[slot] += sec;
  } else {
    uint32_t idx = rtcRec.day - day - 1;
    if (idx < HISTORY_DAYS) rtcRec.hist[idx][slot] += sec;
  }
}

void account(int slot, int64_t from, int64_t to) {
  if (to <= from) return;
  if (!clockValid(from) || !clockValid(to)) {
    rtcRec.today[slot] += (uint32_t)(to - from);
    return;
  }
  int64_t minStart = to - (int64_t)(HISTORY_DAYS + 1) * 86400LL;
  if (from < minStart) from = minStart;
  for (uint32_t d = dayOf(from); d <= dayOf(to); d++) {
    int64_t dayStart = (int64_t)d * 86400LL, dayEnd = dayStart + 86400LL;
    int64_t a = (from > dayStart) ? from : dayStart;
    int64_t b = (to < dayEnd) ? to : dayEnd;
    if (b > a) addToDay(d, slot, (uint32_t)(b - a));
  }
}

void onClockSet(int64_t newNow) {
  uint32_t d = dayOf(newNow);
  if (rtcRec.day == 0 || d < rtcRec.day) rtcRec.day = d;
  else if (d > rtcRec.day) advanceTo(d);
}

void resetToday() { rtcRec.today[0] = rtcRec.today[1] = 0; }
void resetAll()   { resetToday(); memset(rtcRec.hist, 0, sizeof(rtcRec.hist)); }

}  // namespace Storage

static void accountUpTo(int64_t now) {
  if (now > rtcLastAccountSec)
    Storage::account(rtcState == STATE_OUT ? SLOT_WORN : SLOT_IN, rtcLastAccountSec, now);
  rtcLastAccountSec = now;
}

// ============================================================
// 7. BATTERY
// ============================================================
namespace Battery {

static const struct { uint16_t mv; uint8_t pct; } CURVE[] = {
  {4200, 100}, {4100, 90}, {4000, 78}, {3900, 62}, {3800, 45},
  {3730, 30},  {3680, 18}, {3600, 8},  {3500, 3},  {3300, 0}};

uint32_t readMilliVolts() {
  uint32_t sum = 0;
  for (int i = 0; i < 16; i++) { sum += analogReadMilliVolts(BATTERY_ADC_PIN); delay(1); }
  return (uint32_t)((sum / 16.0f) * BATTERY_DIVIDER_RATIO);
}

uint8_t percentFromMv(uint32_t mv) {
  const size_t n = sizeof(CURVE) / sizeof(CURVE[0]);
  if (mv >= CURVE[0].mv) return 100;
  if (mv <= CURVE[n - 1].mv) return 0;
  for (size_t i = 1; i < n; i++) {
    if (mv >= CURVE[i].mv) {
      uint32_t span = CURVE[i - 1].mv - CURVE[i].mv;
      uint32_t off  = mv - CURVE[i].mv;
      return CURVE[i].pct + (CURVE[i - 1].pct - CURVE[i].pct) * off / span;
    }
  }
  return 0;
}

}  // namespace Battery

// ============================================================
// 8. BUZZER
// ============================================================
namespace Buzzer {

struct Step    { uint16_t freq; uint16_t ms; };
struct Pattern { const Step *steps; uint8_t len; bool loop; };

static const Step LOST_STEPS[]     = {{FREQ_HIGH, 180}, {0, 70}, {FREQ_LOW, 180}, {0, 70}};
static const Step FIND_STEPS[]     = {{FREQ_HIGH, 150}, {0, 100}};
static const Step REMINDER_STEPS[] = {{FREQ_MID, 150}, {0, 150}, {FREQ_MID, 150}, {0, 1500}};
static const Step STARTUP_STEPS[]  = {{FREQ_LOW, 120}, {0, 60}, {FREQ_MID, 120}, {0, 60}, {FREQ_HIGH, 250}};
static const Pattern LOST     = {LOST_STEPS,     sizeof(LOST_STEPS)     / sizeof(Step), true};
static const Pattern FIND     = {FIND_STEPS,     sizeof(FIND_STEPS)     / sizeof(Step), true};
static const Pattern REMINDER = {REMINDER_STEPS, sizeof(REMINDER_STEPS) / sizeof(Step), true};
static const Pattern STARTUP  = {STARTUP_STEPS,  sizeof(STARTUP_STEPS)  / sizeof(Step), false};
static const Pattern *current = nullptr;
static uint8_t  idx = 0;
static uint32_t stepStartMs = 0;
static bool     attached = false;
static void hwBegin() {
#if BUZZER_ACTIVE
pinMode(BUZZER_PIN, OUTPUT);
#else
if (attached) return;
#if CORE_V3
ledcAttach(BUZZER_PIN, FREQ_MID, BUZZER_LEDC_RES_BITS);
#else
ledcSetup(BUZZER_LEDC_CHANNEL, FREQ_MID, BUZZER_LEDC_RES_BITS);
ledcAttachPin(BUZZER_PIN, BUZZER_LEDC_CHANNEL);
#endif
attached = true;
#endif
}
static void hwSound(uint32_t freq) {
#if BUZZER_ACTIVE
digitalWrite(BUZZER_PIN, freq ? HIGH : LOW);
#else
if (!attached) return;
#if CORE_V3
ledcWriteTone(BUZZER_PIN, freq);
#else
ledcWriteTone(BUZZER_LEDC_CHANNEL, freq);
#endif
#endif
}
static void hwEnd() {
hwSound(0);
#if !BUZZER_ACTIVE
if (attached) {
#if CORE_V3
ledcDetach(BUZZER_PIN);
#else
ledcDetachPin(BUZZER_PIN);
#endif
attached = false;
}
#endif
pinMode(BUZZER_PIN, OUTPUT);
digitalWrite(BUZZER_PIN, LOW);
}
void play(const Pattern &p) {
if (current == &p) return;
current = &p; idx = 0; stepStartMs = millis();
hwBegin();
hwSound(p.steps[0].freq);
}
void stop() {
if (current) { current = nullptr; hwEnd(); }
}
bool onceBusy() { return current && !current->loop; }
void update() {
if (!current) return;
if (millis() - stepStartMs >= current->steps[idx].ms) {
idx++;
if (idx >= current->len) {
if (current->loop) idx = 0;
else { stop(); return; }
}
stepStartMs = millis();
hwSound(current->steps[idx].freq);
}
}
}  // namespace Buzzer
// ============================================================
// 9. BLE + WEB SERIAL STREAM HELPER
// ============================================================
namespace Ble {
static BLEServer *server = nullptr;
static BLECharacteristic *todayChar = nullptr, *histChar = nullptr, *battChar = nullptr;
volatile bool     connected = false;
volatile uint16_t connId = 0;
volatile uint32_t lastActivityMs = 0;
volatile bool     pendingTimeSync = false;
volatile uint32_t pendingEpoch = 0;
volatile uint8_t  pendingCommand = 0;
void publishToday(bool notify) {
accountUpTo(nowSec());
// Clean machine-readable line for Google AI Studio Web Serial app:
// Format: APP_DATA|STATE|WORN_SECONDS|IN_CASE_SECONDS
Serial.printf("APP_DATA|%s|%lu|%lu\\n",
rtcState == STATE_OUT ? "IN_MOUTH" : "IN_CASE",
(unsigned long)rtcRec.today[SLOT_WORN],
(unsigned long)rtcRec.today[SLOT_IN]);
if (!todayChar) return;
uint8_t b[9];
memcpy(b,     &rtcRec.today[SLOT_WORN], 4);
memcpy(b + 4, &rtcRec.today[SLOT_IN],   4);
b[8] = rtcState;
todayChar->setValue(b, sizeof(b));
if (notify && connected) todayChar->notify();
}
void publishHistory() {
if (histChar) histChar->setValue((uint8_t *)rtcRec.hist, sizeof(rtcRec.hist));
}
void publishBattery(bool notify) {
if (!battChar) return;
uint32_t mv = Battery::readMilliVolts();
uint8_t pct = Battery::percentFromMv(mv);
battChar->setValue(&pct, 1);
if (notify && connected) battChar->notify();
LOG("[BATT] %lu mV -> %u %%", (unsigned long)mv, pct);
}
class ServerCb : public BLEServerCallbacks {
void onConnect(BLEServer *, esp_ble_gatts_cb_param_t *param) override {
connected = true; connId = param->connect.conn_id; lastActivityMs = millis();
LOG("[BLE] phone connected");
}
void onDisconnect(BLEServer *) override {
connected = false;
LOG("[BLE] phone disconnected");
BLEDevice::startAdvertising();
}
};
class ReadCb : public BLECharacteristicCallbacks {
void onRead(BLECharacteristic *) override { lastActivityMs = millis(); }
};
class TimeSyncCb : public BLECharacteristicCallbacks {
void onWrite(BLECharacteristic *c) override {
lastActivityMs = millis();
if (c->getLength() >= 4) { uint32_t e; memcpy(&e, c->getData(), 4); pendingEpoch = e; pendingTimeSync = true; }
}
};
class CommandCb : public BLECharacteristicCallbacks {
void onWrite(BLECharacteristic *c) override {
lastActivityMs = millis();
if (c->getLength() >= 1) pendingCommand = c->getData()[0];
}
};
void start() {
BLEDevice::init(DEVICE_NAME);
BLEDevice::setPower(ESP_PWR_LVL_N0);
server = BLEDevice::createServer();
server->setCallbacks(new ServerCb());
BLEService *svc = server->createService(SERVICE_UUID);
todayChar = svc->createCharacteristic(CHAR_TODAY_UUID,
BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY);
todayChar->setCallbacks(new ReadCb());
#if NEED_BLE2902
todayChar->addDescriptor(new BLE2902());
#endif
BLECharacteristic *timeChar = svc->createCharacteristic(CHAR_TIMESYNC_UUID, BLECharacteristic::PROPERTY_WRITE);
timeChar->setCallbacks(new TimeSyncCb());
histChar = svc->createCharacteristic(CHAR_HISTORY_UUID, BLECharacteristic::PROPERTY_READ);
histChar->setCallbacks(new ReadCb());
BLECharacteristic *cmdChar = svc->createCharacteristic(CHAR_COMMAND_UUID, BLECharacteristic::PROPERTY_WRITE);
cmdChar->setCallbacks(new CommandCb());
svc->start();
BLEService *batSvc = server->createService(BLEUUID((uint16_t)0x180F));
battChar = batSvc->createCharacteristic(BLEUUID((uint16_t)0x2A19),
BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY);
#if NEED_BLE2902
battChar->addDescriptor(new BLE2902());
#endif
batSvc->start();
publishToday(false);
publishHistory();
publishBattery(false);
BLEAdvertising *adv = BLEDevice::getAdvertising();
adv->addServiceUUID(SERVICE_UUID);
adv->setScanResponse(true);
adv->setMinInterval(160);
adv->setMaxInterval(320);
BLEDevice::startAdvertising();
LOG("[BLE] advertising as %s", DEVICE_NAME);
}
void disconnectAll() {
if (connected && server) { server->disconnect(connId); delay(150); }
}
}  // namespace Ble
// ============================================================
// 10. SLEEP MANAGEMENT
// ============================================================
namespace Sleep {
void releaseHolds() {
rtc_gpio_hold_dis(SWITCH_PIN);
gpio_hold_dis(BUZZER_PIN);
gpio_deep_sleep_hold_dis();
rtc_gpio_deinit(SWITCH_PIN);
}
[[noreturn]] void enter() {
Buzzer::stop();
pinMode(BUZZER_PIN, OUTPUT);
digitalWrite(BUZZER_PIN, LOW);
int64_t now = nowSec();
if (now - rtcLastCheckpointSec >= (int64_t)CHECKPOINT_S) {
accountUpTo(now);
Storage::persist();
}
int inLevel   = (RETAINER_IN_LEVEL == HIGH) ? 1 : 0;
int wakeLevel = (rtcState == STATE_IN) ? !inLevel : inLevel;
esp_sleep_pd_config(ESP_PD_DOMAIN_RTC_PERIPH, ESP_PD_OPTION_ON);
esp_sleep_enable_ext0_wakeup(SWITCH_PIN, wakeLevel);
rtc_gpio_pullup_en(SWITCH_PIN);
rtc_gpio_pulldown_dis(SWITCH_PIN);
rtc_gpio_hold_en(SWITCH_PIN);
esp_sleep_enable_timer_wakeup((uint64_t)CYCLE_SLEEP_S * 1000000ULL);
gpio_hold_en(BUZZER_PIN);
gpio_deep_sleep_hold_en();
LOG("[SLEEP] %s, next check-in in %lu s", rtcState == STATE_OUT ? "worn" : "in case", (unsigned long)CYCLE_SLEEP_S);
#if LOG_ENABLED
Serial.flush();
#endif
esp_deep_sleep_start();
while (true) {}
}
}  // namespace Sleep
// ============================================================
// 11. STATE CHANGES
// ============================================================
static void changeState(bool nowInside) {
int64_t now = nowSec();
accountUpTo(now);
rtcState = nowInside ? STATE_IN : STATE_OUT;
if (nowInside) { rtcInsertedSec = now; rtcReminderDone = false; }
Storage::persist();
windowStartMs = millis();
windowLenMs   = EVENT_WINDOW_MS;
LOG("[STATE] %s | today: worn=%lu s, in case=%lu s",
nowInside ? "retainer INSIDE (not worn)" : "retainer OUT (worn)",
(unsigned long)rtcRec.today[SLOT_WORN], (unsigned long)rtcRec.today[SLOT_IN]);
}
// ============================================================
// 12. SETUP
// ============================================================
void setup() {
Serial.begin(115200);
delay(200);
LOG("==== Retainer Case v6 DEMO + USB Web Serial (USB_JURY_DEMO=%d) ====", USB_JURY_DEMO);
Power::init();
Sleep::releaseHolds();
pinMode(BUZZER_PIN, OUTPUT);
digitalWrite(BUZZER_PIN, LOW);
pinMode(SWITCH_PIN, INPUT_PULLUP);
Storage::load();
esp_sleep_wakeup_cause_t cause = esp_sleep_get_wakeup_cause();
const char *why = (cause == ESP_SLEEP_WAKEUP_EXT0)  ? "switch wake" :
(cause == ESP_SLEEP_WAKEUP_TIMER) ? "timer wake"  : "cold boot";
LOG("[BOOT] %s", why);
bool inside = stableRead(readInside);
int64_t now = nowSec();
windowStartMs = millis();
windowLenMs = WINDOW_MS;
bool stateChanged = false;
if (!rtcStateValid) {
rtcStateValid = true;
rtcState = inside ? STATE_IN : STATE_OUT;
rtcLastAccountSec = rtcInsertedSec = rtcLastCheckpointSec = now;
rtcReminderDone = false;
} else {
accountUpTo(now);
if (inside != (rtcState == STATE_IN)) { changeState(inside); stateChanged = true; }
}
#if !USB_JURY_DEMO
if (cause == ESP_SLEEP_WAKEUP_EXT0 && !stateChanged) Sleep::enter();
#endif
retainerDebounce.begin(inside);
Ble::start();
#if POWERON_BEEP
if (cause != ESP_SLEEP_WAKEUP_EXT0 && cause != ESP_SLEEP_WAKEUP_TIMER) Buzzer::play(Buzzer::STARTUP);
#endif
}
// ============================================================
// 13. LOOP
// ============================================================
static uint32_t lastPublishMs = 0;
static bool     reminderRunning = false; static uint32_t reminderStartMs = 0;
static bool     ringActive = false;      static uint32_t ringStartMs = 0;
static bool     lostAlertActive = false; static uint32_t lostAlertStartMs = 0;
static void checkUsbSerialCommands() {
while (Serial.available() > 0) {
String cmd = Serial.readStringUntil('\\n');
cmd.trim();
if (cmd == "RING") {
Ble::pendingCommand = 0x10;
} else if (cmd == "STOP") {
Ble::pendingCommand = 0x11;
} else if (cmd == "RESET") {
Ble::pendingCommand = 0x01;
}
}
}
static void processPending() {
if (Ble::pendingTimeSync) {
Ble::pendingTimeSync = false;
int64_t epoch = (int64_t)Ble::pendingEpoch;
if (epoch >= 1700000000LL) {
int64_t before = nowSec();
accountUpTo(before);
struct timeval tv = {(time_t)epoch, 0};
settimeofday(&tv, nullptr);
int64_t delta = epoch - before;
rtcLastAccountSec    += delta;
rtcInsertedSec       += delta;
rtcLastCheckpointSec += delta;
Storage::onClockSet(epoch);
Storage::persist();
Ble::publishHistory();
Ble::publishToday(true);
LOG("[TIME] synced to %lld", (long long)epoch);
}
}
uint8_t cmd = Ble::pendingCommand;
if (cmd) {
Ble::pendingCommand = 0;
accountUpTo(nowSec());
switch (cmd) {
case 0x01: Storage::resetToday(); Storage::persist(); LOG("[CMD] reset today"); break;
case 0x02: Storage::resetAll();   Storage::persist(); LOG("[CMD] reset today + history"); break;
case 0x10: ringActive = true; ringStartMs = millis(); LOG("[CMD] ring (find my case)"); break;
case 0x11: ringActive = false; lostAlertActive = false; LOG("[CMD] stop ringing"); break;
case 0x12: ringActive = false; lostAlertActive = false; rtcReminderDone = true; LOG("[CMD] mute all alarms"); break;
case 0x13: lostAlertActive = true; lostAlertStartMs = millis(); LOG("[CMD] app-triggered lost alarm"); break;
default:   LOG("[CMD] unknown 0x%02x", cmd); break;
}
Ble::publishHistory();
Ble::publishToday(true);
}
}
void loop() {
uint32_t now = millis();
if (retainerDebounce.update(readInside())) {
changeState(retainerDebounce.state());
Ble::publishToday(true);
}
checkUsbSerialCommands();
processPending();
bool linked = Ble::connected;
if (now - lastPublishMs >= WEAR_UPDATE_MS) { lastPublishMs = now; Ble::publishToday(true); }
// --- 1-hour in-case reminder (30 s in DEMO_MODE) ---
bool reminder = (rtcState == STATE_IN) && !rtcReminderDone &&
(nowSec() - rtcInsertedSec >= (int64_t)REMINDER_DELAY_S);
if (reminder) {
if (!reminderRunning) { reminderRunning = true; reminderStartMs = now; LOG("[REMINDER] retainer inside too long -> buzzing"); }
if (now - reminderStartMs >= REMINDER_MAX_BUZZ_MS) { rtcReminderDone = true; reminder = false; LOG("[REMINDER] gave up"); }
} else {
reminderRunning = false;
}
// --- App-triggered "Find my case" / lost alarm timeouts ---
if (ringActive && now - ringStartMs >= FIND_MAX_MS) ringActive = false;
if (lostAlertActive && now - lostAlertStartMs >= FIND_MAX_MS) lostAlertActive = false;
// --- Buzzer priority: find my case (0x10) > app lost alarm (0x13) > in-case reminder ---
if (!Buzzer::onceBusy()) {
if      (ringActive)      Buzzer::play(Buzzer::FIND);
else if (lostAlertActive) Buzzer::play(Buzzer::LOST);
else if (reminder)        Buzzer::play(Buzzer::REMINDER);
else                      Buzzer::stop();
}
// --- Sleep only when USB_JURY_DEMO is 0 ---
#if !USB_JURY_DEMO
bool keepAwake = ringActive || lostAlertActive || reminder || Buzzer::onceBusy();
if (!keepAwake) {
bool done = linked ? (now - Ble::lastActivityMs >= LINK_DWELL_MS)
: (now - windowStartMs >= windowLenMs);
if (done) {
Ble::disconnectAll();
Sleep::enter();
}
}
#endif
Buzzer::update();
delay(10);
}`;
