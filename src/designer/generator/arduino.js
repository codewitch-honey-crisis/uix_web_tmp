// Arduino, on an ESP32 or a Raspberry Pi chip, with LovyanGFX or TFT_eSPI for the display: as a
// PlatformIO project, or a sketch for the Arduino IDE. Which panel it is, and its pins, are in one
// file that the user fills in
import { GENERATED } from './ui';

const UIX = "^2.3.0";
// pins are what the file begins with. They're what's usual for the chip's own SPI
export const CHIPS = [
    { id: "esp32", label: "ESP32", esp: true, pioBoard: "esp32dev", host: "VSPI_HOST", pins: { sclk: 18, mosi: 23, miso: 19, cs: 5, dc: 21, rst: 22, bl: -1, touch: -1 } },
    { id: "esp32s3", label: "ESP32-S3", esp: true, pioBoard: "esp32-s3-devkitc-1", host: "SPI3_HOST", pins: { sclk: 12, mosi: 11, miso: 13, cs: 10, dc: 9, rst: 8, bl: -1, touch: -1 } },
    { id: "esp32c3", label: "ESP32-C3", esp: true, pioBoard: "esp32-c3-devkitm-1", host: "SPI2_HOST", pins: { sclk: 4, mosi: 6, miso: 5, cs: 7, dc: 2, rst: 3, bl: -1, touch: -1 } },
    { id: "rp2040", label: "RP2040 (Pico)", pioBoard: "rpipico", host: "0", pins: { sclk: 18, mosi: 19, miso: 16, cs: 17, dc: 20, rst: 21, bl: 22, touch: 15 } },
    { id: "rp2350", label: "RP2350 (Pico 2)", pioBoard: "rpipico2", host: "0", pins: { sclk: 18, mosi: 19, miso: 16, cs: 17, dc: 20, rst: 21, bl: 22, touch: 15 } },
];
export const LIBRARIES = [["lovyan", "LovyanGFX"], ["tft_espi", "TFT_eSPI"]];
export const chipOf = (options) => CHIPS.find((c) => c.id === options.chip) ?? CHIPS[0];
export const isSketch = (options) => options.build === "arduino";
const isTft = (options) => options.graphics === "tft_espi";

// What's likely, from the chip and the size. Two boards are common enough to begin with their pins
const wiring = (project) => {
    const chip = chipOf(project.target.options), { width, height } = project.display, w = Math.min(width, height), h = Math.max(width, height);
    const base = { w, h, turned: width > height, chip, host: chip.host, clock: 40000000, invert: false, offsetX: 0, offsetY: 0, offsetRotation: 0, ...chip.pins };
    if (chip.id === "esp32" && w === 240 && h === 320) {
        return { ...base, is: "a Cheap Yellow Display (ESP32-2432S028) with an ILI9341", driver: "ILI9341", host: "HSPI_HOST", sclk: 14, mosi: 13, miso: 12, cs: 15, dc: 2, rst: -1, bl: 21, offsetRotation: 2, cyd: true };
    }
    if (chip.id === "esp32" && w === 135 && h === 240) {
        return { ...base, is: "a LilyGO TTGO T-Display", driver: "ST7789", invert: true, offsetX: 52, offsetY: 40, sclk: 18, mosi: 19, miso: -1, cs: 5, dc: 16, rst: 23, bl: 4, ttgo: true };
    }
    const driver = w === 240 && h === 320 ? "ILI9341" : w <= 240 && h <= 320 ? "ST7789" : "ST7796";
    return { ...base, is: `an ${driver} on SPI`, driver, invert: driver === "ST7789" };
};
const YOURS = "This file is yours. The designer makes it to begin with, and you keep your own when you generate again.";
const intro = (w, tft) => `// ${YOURS}
//
// What the display is, and which pins it's on. Everything that depends on your board is in here.
// As it is, it's for ${w.is}. ${w.cyd || w.ttgo ? "For anything else, change it." : "The pins are only an example, so put yours."}${w.cyd ? `
// (Some of these, usually the ones with two USB sockets, have an ST7789 instead${tft ? ": ST7789_DRIVER, with TFT_RGB_ORDER as TFT_BGR" : ": Panel_ST7789, with an offset_rotation of 0, and 2 for the touch panel"}.)` : ""}
`;

const lovyanConfig = (project) => {
    const w = wiring(project), { chip } = w;
    const touch = w.cyd ? { x: [300, 3900], y: [3700, 200], sclk: 25, mosi: 32, miso: 39, cs: 33, host: -1, shared: false, why: "  // (-1: it's on pins of its own, in software)" }
        : w.touch >= 0 ? { x: [300, 3900], y: [3900, 300], sclk: w.sclk, mosi: w.mosi, miso: w.miso, cs: w.touch, host: w.host, shared: true, why: "" } : undefined;
    return `${intro(w)}//
// LovyanGFX has settings for many boards already. To use one of those, take out the class below, and
// include it instead. It has to be called LGFX, as all of LovyanGFX's own are:
//
${chip.esp ? `//   #define LGFX_AUTODETECT                                                     // finds out which it is: M5Stack, TTGO,
//   #include <LGFX_AUTODETECT.hpp>                                              // Cheap Yellow Display and more
//   #include <lgfx_user/LGFX_Waveshare_ESP32S3_Touch_LCD_43.h>                  // Waveshare ESP32-S3 4.3"
//   #include <lgfx_user/LGFX_ESP32S3_RGB_MakerfabsParallelTFTwithTouch43.h>     // MaTouch 4.3"
//
// The rest are` : "// They're"} in https://github.com/lovyan03/LovyanGFX/tree/master/src/lgfx_user
// Some displays are wide to begin with, as those of 800x480 are, so they need a UI_DISPLAY_ROTATION of 0.
#ifndef DISPLAY_CONFIG_HPP
#define DISPLAY_CONFIG_HPP
#define LGFX_USE_V1
#include <LovyanGFX.hpp>

/// How the display's turned: 0 to 3, by quarter turns. It has to come out at ${project.display.width} by ${project.display.height}
#define UI_DISPLAY_ROTATION ${w.turned ? 1 : 0}
/// The backlight, from 0 to 255
#define UI_DISPLAY_BRIGHTNESS 200

class LGFX : public lgfx::LGFX_Device {
    lgfx::Bus_SPI m_bus;
    lgfx::Panel_${w.driver} m_panel;  // the driver chip. There are more, in LovyanGFX's src/lgfx/v1/panel
${w.bl >= 0 ? "" : "    // (if a pin turns the backlight on, take out the // here and below)\n    // "}${w.bl >= 0 ? "    " : ""}lgfx::Light_PWM m_light;
${touch ? "" : "    // (and here, if there's a touch panel. Touch_FT5x06, Touch_GT911 and Touch_CST816S are for I2C)\n    // "}${touch ? "    " : ""}lgfx::Touch_XPT2046 m_touch;

   public:
    LGFX() {
        {
            auto c = m_bus.config();
            c.spi_host = ${w.host};
            c.freq_write = ${w.clock};
            c.freq_read = 16000000;
${chip.esp ? "            c.dma_channel = SPI_DMA_CH_AUTO;\n" : ""}            c.pin_sclk = ${w.sclk};
            c.pin_mosi = ${w.mosi};
            c.pin_miso = ${w.miso};  // -1 if there isn't one
            c.pin_dc = ${w.dc};
            m_bus.config(c);
            m_panel.setBus(&m_bus);
        }
        {
            auto c = m_panel.config();
            c.pin_cs = ${w.cs};
            c.pin_rst = ${w.rst};
            c.panel_width = ${w.w};    // before it's turned
            c.panel_height = ${w.h};
            c.offset_x = ${w.offsetX};  // where the glass begins in the chip's memory, if the picture's shifted
            c.offset_y = ${w.offsetY};
            c.offset_rotation = ${w.offsetRotation};
            c.invert = ${w.invert};     // turn this around if it looks like a negative
            c.rgb_order = false;  // and this if red and blue are swapped
            c.readable = false;
            c.bus_shared = ${!!touch?.shared};  // whether anything else is on the same SPI bus: touch, or an SD card
            m_panel.config(c);
        }
${w.bl >= 0 ? `        {
            auto c = m_light.config();
            c.pin_bl = ${w.bl};
            c.invert = false;
            m_light.config(c);
            m_panel.setLight(&m_light);
        }
` : `        // {
        //     auto c = m_light.config();
        //     c.pin_bl = 4;
        //     m_light.config(c);
        //     m_panel.setLight(&m_light);
        // }
`}${touch ? `        {
            auto c = m_touch.config();
            c.x_min = ${touch.x[0]};  // what it reads at each edge. A minimum can be more than its maximum
            c.x_max = ${touch.x[1]};
            c.y_min = ${touch.y[0]};
            c.y_max = ${touch.y[1]};
            c.pin_int = -1;
            c.bus_shared = ${touch.shared};
            c.spi_host = ${touch.host};${touch.why}
            c.pin_sclk = ${touch.sclk};
            c.pin_mosi = ${touch.mosi};
            c.pin_miso = ${touch.miso};
            c.pin_cs = ${touch.cs};
            m_touch.config(c);
            m_panel.setTouch(&m_touch);
        }
` : `        // {
        //     auto c = m_touch.config();
        //     c.x_min = 300, c.x_max = 3900, c.y_min = 3900, c.y_max = 300;
        //     c.bus_shared = true;  // and set bus_shared for the panel too, above
        //     c.spi_host = ${w.host};
        //     c.pin_sclk = ${w.sclk}, c.pin_mosi = ${w.mosi}, c.pin_miso = ${w.miso}, c.pin_cs = 1;
        //     m_touch.config(c);
        //     m_panel.setTouch(&m_touch);
        // }
`}        setPanel(&m_panel);
    }
};
#endif
`;
};

const tftConfig = (project) => {
    const w = wiring(project), { chip } = w, sized = w.driver !== "ILI9341";
    const lines = [];
    const define = (name, value, why) => lines.push(`#define ${name}${value === undefined ? "" : ` ${value}`}${why ? `  // ${why}` : ""}`);
    const pin = (name, value, why) => value >= 0 || name === "TFT_RST" ? define(name, value, why) : lines.push(`// #define ${name} 0${why ? `  // ${why}` : ""}`);
    define("USER_SETUP_ID", 0);
    define(w.cyd ? "ILI9341_2_DRIVER" : `${w.driver}_DRIVER`, undefined, "the driver chip. TFT_eSPI's own User_Setup.h lists them all");
    if (sized) { define("TFT_WIDTH", w.w, "before it's turned"); define("TFT_HEIGHT", w.h); }
    if (w.ttgo) define("CGRAM_OFFSET", undefined, "the glass doesn't begin where the chip's memory does");
    lines.push("// #define TFT_INVERSION_ON   // if it looks like a negative", "// #define TFT_RGB_ORDER TFT_BGR  // or TFT_RGB, if red and blue are swapped", "");
    if (w.cyd || chip.id === "esp32s3") define("USE_HSPI_PORT", undefined, w.cyd ? "which of the chip's two SPI ports it's on" : "the other one doesn't work with every version of Espressif's core");
    pin("TFT_SCLK", w.sclk);
    pin("TFT_MOSI", w.mosi);
    pin("TFT_MISO", w.miso, w.miso < 0 ? "if it has one" : undefined);
    pin("TFT_CS", w.cs);
    pin("TFT_DC", w.dc);
    pin("TFT_RST", w.rst, w.rst < 0 ? "-1: it's reset along with the chip" : undefined);
    pin("TFT_BL", w.bl, w.bl < 0 ? "if a pin turns the backlight on" : "the backlight");
    lines.push(w.bl >= 0 ? "#define TFT_BACKLIGHT_ON HIGH" : "// #define TFT_BACKLIGHT_ON HIGH", "", `#define SPI_FREQUENCY ${w.clock}`, "#define SPI_READ_FREQUENCY 16000000", "#define SPI_TOUCH_FREQUENCY 2500000", "",
        "// An XPT2046 touch panel that's on the same SPI pins as the display only needs this. ui_touch.cpp reads it");
    lines.push(w.touch >= 0 ? `#define TOUCH_CS ${w.touch}` : "// #define TOUCH_CS 1", "",
        "// One that's on pins of its own needs these instead. X and Y are as the screen is when it's turned: what's",
        "// read at each edge. A minimum can be more than its maximum");
    // (what it reads on a Cheap Yellow Display, lying on its side or standing up)
    const own = [["UI_TOUCH_SCLK", 25], ["UI_TOUCH_MOSI", 32], ["UI_TOUCH_MISO", 39], ["UI_TOUCH_CS", 33], ["UI_TOUCH_SWAP_XY", w.turned ? 0 : 1],
        ["UI_TOUCH_X_MIN", w.turned ? 200 : 3800], ["UI_TOUCH_X_MAX", w.turned ? 3700 : 240], ["UI_TOUCH_Y_MIN", w.turned ? 240 : 200], ["UI_TOUCH_Y_MAX", w.turned ? 3800 : 3700]];
    for (const [n, v] of own) lines.push(`${w.cyd ? "" : "// "}#define ${n} ${v}`);
    return `${intro(w, true)}${isSketch(project.target.options) ? `//
// **Copy this over the User_Setup.h that's in the TFT_eSPI library's own folder**, and again each time
// that you change it. The library can't see what's in a sketch. This folder is only where yours is kept.
` : `//
// TFT_eSPI finds it here by itself, so there's nothing to change in the library.
`}#ifndef UI_TFT_SETUP
#define UI_TFT_SETUP  // (so that ui_display.cpp can tell that it was this one that was used)

/// How the display's turned: 0 to 3, by quarter turns. It has to come out at ${project.display.width} by ${project.display.height}
#define UI_DISPLAY_ROTATION ${w.turned ? 1 : 0}

${lines.join("\n")}
#endif
`;
};

const header = (tft) => `${GENERATED}//
// The display, through ${tft ? "TFT_eSPI" : "LovyanGFX"}.
#ifndef UI_DISPLAY_HPP
#define UI_DISPLAY_HPP
#include "ui_types.hpp"

/// The display
extern ui::display_type lcd;
/// Turns the panel on, and gets the display ready to use. Call it from setup()
/// @return false if the panel isn't the size that the screens were designed for
bool ui_display_initialize();
/// Draws what has to be drawn, and reads the touch panel. Call it from loop()
void ui_display_update();
${tft ? `/// Reads the touch panel. It's in ui_touch.cpp, which is yours
/// @param x receives where it's touched, in pixels from the left, as the display is turned
/// @param y receives how far down that is
/// @return true if it's being touched
bool ui_touch_read(int* x, int* y);
/// Gets the touch panel ready
void ui_touch_initialize();
` : ""}#endif
`;
const update = `void ui_display_update() {
    (void)lcd.update();
    // there's nothing to hurry for when nothing's moving, and other tasks have to run now and then
    if (lcd.state() == uix::update_state::idle) delay(1);
    else yield();
}
`;
const shared = (buffers) => `static_assert(ui::pixel_type::bit_depth == 16, "This needs 16-bit color: change it in the designer, under Display");

ui::display_type lcd({ui::width, ui::height}, ui::display_palette());
static gfx::font_glyph_cache glyphs;
static gfx::static_draw_cache<4096> scratch;
// a tenth of the display at a time, if that isn't a lot
static constexpr size_t tenth = (size_t(ui::width) * ui::height * 2 / 10 + 3) & ~size_t(3);
static constexpr size_t buffer_size = tenth > 32768 ? 32768 : tenth;
alignas(4) static uint8_t buffer1[buffer_size]${buffers > 1 ? ", buffer2[buffer_size]" : ""};
`;

const lovyanSource = `${GENERATED}#include <Arduino.h>

#include "ui_display.hpp"
#include "display_config.hpp"

${shared(2)}
static LGFX panel;
static bool last_piece = false;

// Begins sending a piece. The next one's drawn while it goes
static void flush(const uix::flush_info& info, void*) {
    // (what's 16 bits and big endian is swapped, to LovyanGFX)
    using panel_pixel = gfx::helpers::conditional_t<ui::pixel_type::byte_order == gfx::endian::big, lgfx::swap565_t, lgfx::rgb565_t>;
    if (panel.getStartCount() == 0) panel.startWrite();
    panel.pushImageDMA(info.bounds.x1, info.bounds.y1, info.bounds.width(), info.bounds.height(), static_cast<const panel_pixel*>(info.data));
    last_piece = info.last;
}
static bool flushed(void*) {
    if (panel.dmaBusy()) return false;
    // (between frames, other things can have the bus)
    if (last_piece) panel.endWrite();
    return true;
}
static uix::pointer_input touch([](uix::pointer_data& data, void*) {
    lgfx::touch_point_t points[UIX_CONTACTS];
    const int count = panel.getTouch(points, UIX_CONTACTS);
    for (int i = 0; i < count; ++i) data.add(int(points[i].x), int(points[i].y));
});

bool ui_display_initialize() {
    if (!panel.init()) return false;
    panel.setRotation(UI_DISPLAY_ROTATION);
    panel.setBrightness(UI_DISPLAY_BRIGHTNESS);
    if (panel.width() != ui::width || panel.height() != ui::height) return false;
    lcd.on_flush_callback(flush);
    lcd.on_flush_poll_callback(flushed);
    lcd.glyph_cache(&glyphs);
    lcd.draw_cache(&scratch);
    if (panel.touch() != nullptr) {
        touch.release_delay(30);  // (some touch panels lose sight of a finger now and then)
        lcd.add(touch);
    }
    return lcd.buffers(uix::update_mode::partial, buffer_size, buffer1, buffer2) == uix::uix_result::success;
}
${update}`;

const tftSource = (sketch) => `${GENERATED}#include <Arduino.h>

#include "ui_display.hpp"
// (after uix, as it defines a lot of names)
#include <TFT_eSPI.h>

#ifndef UI_TFT_SETUP
#error "TFT_eSPI hasn't been set up for this display. ${sketch ? "Copy User_Setup.h from this sketch's TFT_eSPI folder over the one in the TFT_eSPI library's folder" : "It should have found include/tft_setup.h. Is -Iinclude still in platformio.ini, under build_flags?"}"
#endif
${shared(1)}
// (ui_touch.cpp uses it too)
TFT_eSPI ui_tft;

static void flush(const uix::flush_info& info, void*) {
    const int width = info.bounds.width(), height = info.bounds.height();
    ui_tft.startWrite();
    ui_tft.setAddrWindow(info.bounds.x1, info.bounds.y1, width, height);
    ui_tft.pushPixels(info.data, uint32_t(width) * height);
    ui_tft.endWrite();
    lcd.flush_complete();
}
static uix::pointer_input touch([](uix::pointer_data& data, void*) {
    int x, y;
    if (ui_touch_read(&x, &y)) data.add(x, y);
});

bool ui_display_initialize() {
    ui_tft.init();
    ui_tft.setRotation(UI_DISPLAY_ROTATION);
    // (the panel takes the high byte first. What's big endian is that way already)
    ui_tft.setSwapBytes(ui::pixel_type::byte_order != gfx::endian::big);
    if (ui_tft.width() != ui::width || ui_tft.height() != ui::height) return false;
    ui_touch_initialize();
    lcd.on_flush_callback(flush);
    lcd.glyph_cache(&glyphs);
    lcd.draw_cache(&scratch);
    touch.release_delay(30);  // (some touch panels lose sight of a finger now and then)
    lcd.add(touch);
    return lcd.buffers(uix::update_mode::partial, buffer_size, buffer1) == uix::uix_result::success;
}
${update}`;

const touchSource = (setup) => `// ${YOURS}
//
// Where the screen's being touched. TFT_eSPI only knows an XPT2046 that's on the display's own SPI pins.
// This reads that, or one on pins of its own. Which it is comes from ${setup}.
//
// For any other touch panel, include its library, and have it fill in x and y here.
#include <Arduino.h>

#include "ui_display.hpp"
#include <TFT_eSPI.h>

extern TFT_eSPI ui_tft;

#if defined(TOUCH_CS)
void ui_touch_initialize() {
    // What TFT_eSPI's Touch_calibrate example says, for your panel and the way that it's turned:
    // static uint16_t calibration[5] = {275, 3620, 264, 3532, 1};
    // ui_tft.setTouch(calibration);
}
bool ui_touch_read(int* x, int* y) {
    uint16_t tx, ty;
    if (!ui_tft.getTouch(&tx, &ty)) return false;
    *x = tx;
    *y = ty;
    return true;
}
#elif defined(UI_TOUCH_CS)
// Asks it for one thing, and gives back its 12 bits
static int ask(uint8_t what) {
    for (int bit = 7; bit >= 0; --bit) {
        digitalWrite(UI_TOUCH_MOSI, (what >> bit) & 1);
        digitalWrite(UI_TOUCH_SCLK, HIGH);
        digitalWrite(UI_TOUCH_SCLK, LOW);
    }
    int value = 0;
    for (int bit = 0; bit < 16; ++bit) {
        digitalWrite(UI_TOUCH_SCLK, HIGH);
        value = (value << 1) | digitalRead(UI_TOUCH_MISO);
        digitalWrite(UI_TOUCH_SCLK, LOW);
    }
    // (they begin a bit late, and there are three left over)
    return (value >> 3) & 4095;
}
static int middle(int a, int b, int c) { return a > b ? (b > c ? b : a > c ? c : a) : (a > c ? a : b > c ? c : b); }
static int on_screen(int value, int low, int high, int size) {
    const long at = long(value - low) * (size - 1) / (high - low);
    return at < 0 ? 0 : at >= size ? size - 1 : int(at);
}
void ui_touch_initialize() {
    pinMode(UI_TOUCH_CS, OUTPUT);
    digitalWrite(UI_TOUCH_CS, HIGH);
    pinMode(UI_TOUCH_SCLK, OUTPUT);
    digitalWrite(UI_TOUCH_SCLK, LOW);
    pinMode(UI_TOUCH_MOSI, OUTPUT);
    pinMode(UI_TOUCH_MISO, INPUT);
}
bool ui_touch_read(int* x, int* y) {
    digitalWrite(UI_TOUCH_CS, LOW);
    const int z1 = ask(0xB1), z2 = ask(0xC1);
    const bool touched = z1 + 4095 - z2 > 400;
    int across[3] = {}, down[3] = {};
    if (touched) {
        (void)ask(0x91);  // (the first is never much good)
        for (int i = 0; i < 3; ++i) {
            across[i] = ask(0xD1);
            down[i] = ask(0x91);
        }
    }
    (void)ask(0xD0);  // it rests until the next time
    digitalWrite(UI_TOUCH_CS, HIGH);
    if (!touched) return false;
    const int a = middle(across[0], across[1], across[2]), b = middle(down[0], down[1], down[2]);
    *x = on_screen(UI_TOUCH_SWAP_XY ? b : a, UI_TOUCH_X_MIN, UI_TOUCH_X_MAX, ui::width);
    *y = on_screen(UI_TOUCH_SWAP_XY ? a : b, UI_TOUCH_Y_MIN, UI_TOUCH_Y_MAX, ui::height);
    return true;
}
#else
void ui_touch_initialize() {}
bool ui_touch_read(int*, int*) { return false; }
#endif
`;

const main = (folder, config) => `// ${YOURS}
#include <Arduino.h>

#include "${folder}ui.hpp"
#include "${folder}ui_display.hpp"

#ifdef ESP32
// fonts and shapes can take more of the stack than loop() has to begin with
SET_LOOP_TASK_STACK_SIZE(16 * 1024);
#endif

static void stop(const char* why) {
    for (;;) {
        Serial.println(why);
        delay(2000);
    }
}
void setup() {
    Serial.begin(115200);
    if (!ui_display_initialize()) stop("The display wouldn't start, or it's another size. Look at ${config}");
    if (ui::initialize(lcd) != uix::uix_result::success) stop("A font or a picture couldn't be read");
}
void loop() {
    ui_display_update();
    // whatever else has to be done goes here, as long as it doesn't take long
}
`;

const platformio = (chip, tft) => `; ${YOURS}
[env:${chip.id}]
${chip.esp ? `; (this one has version 3.3 of Espressif's Arduino core)
platform = espressif32@^8.0.0` : "platform = https://github.com/maxgerhardt/platform-raspberrypi.git"}
board = ${chip.pioBoard}
framework = arduino
${chip.esp ? `monitor_filters = esp32_exception_decoder
; most of 4 MB of flash, as a big font or picture doesn't fit in what there is otherwise
board_build.partitions = huge_app.csv
` : "board_build.core = earlephilhower\n"}monitor_speed = 115200
${chip.id === "esp32s3" && !tft ? `; for a board with PSRAM, which the big parallel panels need. (It's qio_opi if it has 8 MB, and qio_qspi for most others)
; board_build.arduino.memory_type = qio_opi
; build_flags = -DBOARD_HAS_PSRAM
` : ""}${tft ? "; (so that TFT_eSPI finds include/tft_setup.h)\nbuild_flags = -Iinclude\n" : ""}lib_deps =
    codewitch-honey-crisis/htcw_uix@${UIX}
    ${tft ? "bodmer/TFT_eSPI@^2.5.43" : "lovyan03/LovyanGFX@^1.2.0"}
`;

// where the file with the pins in it is
const configPath = (options) => !isTft(options) ? "src/display_config.hpp" : isSketch(options) ? "TFT_eSPI/User_Setup.h" : "include/tft_setup.h";
export const arduino = {
    id: "arduino", label: "Arduino (ESP32, Raspberry Pi Pico)", folder: "src", arduino: true,
    problems: (project) => {
        const d = project.display;
        return d.format !== "rgb16" || d.custom.on ? ["LovyanGFX and TFT_eSPI are given 16-bit color (RGB565) here, so the display has to have that"] : [];
    },
    generate: (project, name) => {
        const { options } = project.target, chip = chipOf(options), tft = isTft(options), sketch = isSketch(options), config = configPath(options);
        const files = [
            { path: config, text: tft ? tftConfig(project) : lovyanConfig(project), yours: true },
            { path: "src/ui_display.hpp", text: header(tft) },
            { path: "src/ui_display.cpp", text: tft ? tftSource(sketch) : lovyanSource },
        ];
        if (tft) files.push({ path: "src/ui_touch.cpp", text: touchSource(config), yours: true });
        // (the Arduino IDE compiles what's in a sketch's src folder, and the sketch has to have the same name as its folder)
        if (sketch) files.push({ path: `${name}.ino`, text: main("src/", config), yours: true });
        else files.push({ path: "src/main.cpp", text: main("", config), yours: true }, { path: "platformio.ini", text: platformio(chip, tft), yours: true });
        return files;
    },
    readme: (name, options) => {
        const chip = chipOf(options), tft = isTft(options), config = configPath(options);
        const first = `First, put your display's pins in \`${config}\`. It says in there what it's set up for now.\n\n`;
        if (!isSketch(options)) return `${first}Then open the folder in PlatformIO, or:\n\n\`\`\`\npio run -t upload -t monitor\n\`\`\`\n`;
        return `${first}Then, in the Arduino IDE:

1. In the Boards Manager, install ${chip.esp ? "**esp32** by Espressif, 3.0 or later. (Before that, it isn't C++17.)" : "**Raspberry Pi Pico/RP2040/RP2350** by Earle F. Philhower. Its [installation page](https://github.com/earlephilhower/arduino-pico#installation) has the address to add under Preferences. Arduino's own Mbed one won't do."}
2. In the Library Manager, install **${tft ? "TFT_eSPI" : "LovyanGFX"}** and **htcw_uix**, along with what that needs. If htcw_uix isn't there, or is older than 2.3.0, copy these into your sketchbook's \`libraries\` folder: [htcw_uix](https://github.com/codewitch-honey-crisis/uix), [htcw_gfx](https://github.com/codewitch-honey-crisis/gfx), [htcw_ml](https://github.com/codewitch-honey-crisis/htcw_ml), [htcw_io](https://github.com/codewitch-honey-crisis/htcw_io) and [htcw_bits](https://github.com/codewitch-honey-crisis/htcw_bits).
${tft ? `3. Copy \`TFT_eSPI/User_Setup.h\` over the one in \`libraries/TFT_eSPI\`. The library can't see what's in a sketch, so do this again whenever you change it, and when the library's updated.
4.` : "3."} Open \`${name}.ino\`. Keep its folder's name the same as its own. Choose your board${chip.esp ? ", and under Tools, for the Partition Scheme, choose Huge APP if the sketch is too big" : ""}. Upload it.
`;
    },
};
