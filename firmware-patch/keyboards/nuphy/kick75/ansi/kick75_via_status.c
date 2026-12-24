#include "ansi.h"
#include "rgb_matrix.h"
#include "via.h"

#define KICK75_STATUS_PROTOCOL_VERSION 1

enum kick75_custom_value_id {
    KICK75_VALUE_STATUS_BUNDLE = 0x10,
    KICK75_VALUE_SLEEP_ENABLED = 0x11,
    KICK75_VALUE_RGB_RUNTIME_STATE = 0x12,
    KICK75_VALUE_RGB_RUNTIME_PREVIEW = 0x13,
    KICK75_VALUE_RGB_RUNTIME_SAVE = 0x14,
    KICK75_VALUE_PERIODS = 0x15,
    KICK75_SIDE_STATE = 0x16,
    KICK75_SIDE_PREVIEW = 0x17,
    KICK75_SIDE_SAVE = 0x18,
};

extern user_config_t   user_config;
extern DEV_INFO_STRUCT dev_info;

#ifdef RGB_MATRIX_ENABLE
static const uint8_t kick75_rgb_mode_table[] = {
    RGB_MATRIX_SOLID_COLOR,
    RGB_MATRIX_BREATHING,
    RGB_MATRIX_CYCLE_ALL,
    RGB_MATRIX_CYCLE_LEFT_RIGHT,
    RGB_MATRIX_CYCLE_UP_DOWN,
    RGB_MATRIX_RAINBOW_MOVING_CHEVRON,
    RGB_MATRIX_CYCLE_OUT_IN,
    RGB_MATRIX_CYCLE_OUT_IN_DUAL,
    RGB_MATRIX_CYCLE_PINWHEEL,
    RGB_MATRIX_CYCLE_SPIRAL,
    RGB_MATRIX_RAINBOW_BEACON,
    RGB_MATRIX_RAINBOW_PINWHEELS,
    RGB_MATRIX_RAINDROPS,
    RGB_MATRIX_JELLYBEAN_RAINDROPS,
    RGB_MATRIX_HUE_BREATHING,
    RGB_MATRIX_HUE_PENDULUM,
    RGB_MATRIX_HUE_WAVE,
    RGB_MATRIX_TYPING_HEATMAP,
    RGB_MATRIX_DIGITAL_RAIN,
    RGB_MATRIX_SOLID_REACTIVE_SIMPLE,
    RGB_MATRIX_SOLID_REACTIVE,
    RGB_MATRIX_SOLID_REACTIVE_WIDE,
    RGB_MATRIX_SOLID_REACTIVE_MULTIWIDE,
    RGB_MATRIX_SOLID_REACTIVE_CROSS,
    RGB_MATRIX_SOLID_REACTIVE_MULTICROSS,
    RGB_MATRIX_SOLID_REACTIVE_NEXUS,
    RGB_MATRIX_SOLID_REACTIVE_MULTINEXUS,
    RGB_MATRIX_SPLASH,
    RGB_MATRIX_MULTISPLASH,
    RGB_MATRIX_SOLID_SPLASH,
    RGB_MATRIX_SOLID_MULTISPLASH,
};

static uint8_t kick75_rgb_mode_count(void) {
    return (uint8_t)(sizeof(kick75_rgb_mode_table) / sizeof(kick75_rgb_mode_table[0]));
}

static uint8_t kick75_rgb_mode_index_from_qmk(uint8_t qmk_mode) {
    for (uint8_t index = 0; index < kick75_rgb_mode_count(); index++) {
        if (kick75_rgb_mode_table[index] == qmk_mode) {
            return index;
        }
    }

    return 0;
}

static uint8_t kick75_qmk_mode_from_index(uint8_t mode_index) {
    if (mode_index >= kick75_rgb_mode_count()) {
        return kick75_rgb_mode_table[0];
    }

    return kick75_rgb_mode_table[mode_index];
}
#endif

static void kick75_fill_status(uint8_t *value_data) {
    value_data[0]  = KICK75_STATUS_PROTOCOL_VERSION;
    value_data[1]  = dev_info.rf_baterry;
    value_data[2]  = dev_info.rf_charge;
    value_data[3]  = dev_info.link_mode;
    value_data[4]  = dev_info.rf_state;
    value_data[5]  = user_config.sleep_enable ? 1 : 0;
    value_data[6]  = KICK75_DISCONNECT_SLEEP_SECONDS;
    value_data[7]  = KICK75_IDLE_SLEEP_MINUTES;
    value_data[8]  = KICK75_LINK_TIMEOUT_SECONDS;
    value_data[9]  = dev_info.rf_channel;
    value_data[10] = dev_info.ble_channel;
    value_data[11] = dev_info.sys_sw_state;
}

// Optional 17-byte extension to the original 32-byte VIA status report.
static void fill_diag(uint8_t *out) {
    out[0] = 0xD3;
    uint16_t counts[] = {kick_diag.sleeps, kick_diag.wakes, kick_diag.resets,
                         kick_diag.sync_losses};
    for (unsigned i = 0; i < 4; i++) {
        out[1 + i * 2] = counts[i] & 0xff;
        out[2 + i * 2] = counts[i] >> 8;
    }
    out[12] = kick_diag.first_pct;
    out[13] = kick_diag.last_pct;
    uint32_t seconds = (kick_diag.last_ms - kick_diag.first_ms) / 1000;
    // 24-bit seconds cover a full timer cycle. Polls saturate after ~39 days at 5 Hz.
    for (unsigned i = 0; i < 3; i++) {
        out[9 + i] = kick_diag.sleeping_polls >> (8 * i);
        out[14 + i] = seconds >> (8 * i);
    }
}

static void kick75_fill_rgb_runtime(uint8_t *value_data) {
#ifdef RGB_MATRIX_ENABLE
    hsv_t hsv      = rgb_matrix_get_hsv();
    value_data[0]  = rgb_matrix_is_enabled() ? 1 : 0;
    value_data[1]  = kick75_rgb_mode_index_from_qmk(rgb_matrix_get_mode());
    value_data[2]  = rgb_matrix_get_speed();
    value_data[3]  = hsv.h;
    value_data[4]  = hsv.s;
    value_data[5]  = hsv.v;
    value_data[6]  = kick75_rgb_mode_count();
#else
    value_data[0] = 0;
    value_data[1] = 0;
    value_data[2] = 0;
    value_data[3] = 0;
    value_data[4] = 0;
    value_data[5] = 0;
    value_data[6] = 0;
#endif
}

static void kick75_apply_rgb_runtime(const uint8_t *value_data, bool save_to_eeprom) {
#ifdef RGB_MATRIX_ENABLE
    const bool    enabled    = value_data[0] ? true : false;
    const uint8_t mode       = kick75_qmk_mode_from_index(value_data[1]);
    const uint8_t speed      = value_data[2];
    const uint8_t hue        = value_data[3];
    const uint8_t sat        = value_data[4];
    const uint8_t val        = value_data[5];

    if (enabled) {
        if (save_to_eeprom) {
            rgb_matrix_enable();
            rgb_matrix_mode(mode);
            rgb_matrix_set_speed(speed);
            rgb_matrix_sethsv(hue, sat, val);
        } else {
            rgb_matrix_enable_noeeprom();
            rgb_matrix_mode_noeeprom(mode);
            rgb_matrix_set_speed_noeeprom(speed);
            rgb_matrix_sethsv_noeeprom(hue, sat, val);
        }
    } else if (save_to_eeprom) {
        rgb_matrix_disable();
    } else {
        rgb_matrix_disable_noeeprom();
    }

    rgb_matrix_update_pwm_buffers();
#else
    (void)value_data;
    (void)save_to_eeprom;
#endif
}

extern uint8_t side_mode, side_light, side_speed, side_rgb, side_colour;
extern uint8_t side_play_point, side_play_cnt;

static void side_state(uint8_t *p) {
    p[0] = 0xd3;
    p[1] = side_mode;
    p[2] = side_light;
    p[3] = side_speed;
    p[4] = side_rgb;
    p[5] = side_colour;
    p[6] = user_config.ee_side_mode;
    p[7] = user_config.ee_side_light;
    p[8] = user_config.ee_side_speed;
    p[9] = user_config.ee_side_rgb;
    p[10] = user_config.ee_side_colour;
}

static bool side_apply(const uint8_t *p, bool save) {
    if (p[0] != 0xd3 || p[1] > 4 || p[2] > 4 || p[3] > 4 || p[4] > 1 || p[5] > 7)
        return false;
    side_mode = p[1];
    side_light = p[2];
    side_speed = p[3];
    side_rgb = p[4];
    side_colour = p[5];
    side_play_point = side_play_cnt = 0;
    if (save && (user_config.ee_side_mode != side_mode || user_config.ee_side_light != side_light ||
                 user_config.ee_side_speed != side_speed || user_config.ee_side_rgb != side_rgb ||
                 user_config.ee_side_colour != side_colour)) {
        user_config.ee_side_mode = side_mode;
        user_config.ee_side_light = side_light;
        user_config.ee_side_speed = side_speed;
        user_config.ee_side_rgb = side_rgb;
        user_config.ee_side_colour = side_colour;
        eeconfig_update_user_datablock(&user_config, 0, sizeof(user_config));
    }
    return true;
}

void via_custom_value_command_kb(uint8_t *data, uint8_t length) {
    if (length < 3) return;
    uint8_t *command_id = &(data[0]);
    uint8_t *channel_id = &(data[1]);
    uint8_t *value_id   = &(data[2]);
    uint8_t *value_data = &(data[3]);

    (void)length;

    if (*channel_id != id_custom_channel) {
        *command_id = id_unhandled;
        return;
    }

    switch (*command_id) {
        case id_custom_get_value:
            switch (*value_id) {
                case KICK75_SIDE_STATE:
                    if (length < 14) break;
                    side_state(value_data);
                    return;
                case KICK75_VALUE_PERIODS:
                    if (length < 32) break;
                    value_data[0] = 0xD2;
                    for (unsigned i = 0; i < 2; i++) {
                        const kick_period_t *p = &kick_diag.period[i];
                        uint32_t fields[] = {p->ms, (uint32_t)p->drop, p->intervals};
                        for (unsigned j = 0; j < 12; j++)
                            value_data[1 + i * 12 + j] = fields[j / 4] >> (8 * (j % 4));
                    }
                    value_data[25] = kick_diag.excluded;
                    value_data[26] = kick_diag.excluded >> 8;
                    value_data[27] = value_data[28] = 0;
                    return;
                case KICK75_VALUE_STATUS_BUNDLE:
                    kick75_fill_status(value_data);
                    if (length >= 32) fill_diag(data + 15);
                    return;
                case KICK75_VALUE_SLEEP_ENABLED:
                    value_data[0] = user_config.sleep_enable ? 1 : 0;
                    return;
                case KICK75_VALUE_RGB_RUNTIME_STATE:
                    kick75_fill_rgb_runtime(value_data);
                    return;
            }
            break;

        case id_custom_set_value:
            switch (*value_id) {
                case KICK75_SIDE_PREVIEW:
                case KICK75_SIDE_SAVE:
                    if (length < 14 || !side_apply(value_data, *value_id == KICK75_SIDE_SAVE)) break;
                    side_state(value_data);
                    return;
                case KICK75_VALUE_SLEEP_ENABLED:
                    user_config.sleep_enable = value_data[0] ? 1 : 0;
                    eeconfig_update_user_datablock(&user_config, 0, sizeof(user_config));
                    value_data[0] = user_config.sleep_enable ? 1 : 0;
                    return;
                case KICK75_VALUE_RGB_RUNTIME_PREVIEW:
                    kick75_apply_rgb_runtime(value_data, false);
                    kick75_fill_rgb_runtime(value_data);
                    return;
                case KICK75_VALUE_RGB_RUNTIME_SAVE:
                    kick75_apply_rgb_runtime(value_data, true);
                    kick75_fill_rgb_runtime(value_data);
                    return;
            }
            break;
    }

    *command_id = id_unhandled;
}
