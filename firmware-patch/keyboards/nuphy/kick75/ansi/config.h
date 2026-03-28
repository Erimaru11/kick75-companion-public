/*
Copyright 2023 @ Nuphy <https://nuphy.com/>

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 2 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

#pragma once

#include "kick75_local_config.h"

#define EECONFIG_USER_DATA_SIZE     8

#define DEV_MODE_PIN               C0  
#define SYS_MODE_PIN               C1 
#define DC_BOOST_PIN               C2 
#define NRF_RESET_PIN              B4 
#define NRF_BOOT_PIN               B5  
#define NRF_WAKEUP_PIN             C4 
#define RGB_DRIVER_SDB1            C6  
#define RGB_DRIVER_SDB2            C7  

#define UART_DRIVER                SD1
#define UART_TX_PIN                B6
#define UART_TX_PAL_MODE           0
#define UART_RX_PIN                B7
#define UART_RX_PAL_MODE           0

#define IS31FL3733_I2C_ADDRESS_1   0b1010000
#define IS31FL3733_I2C_ADDRESS_2   0b1010011

#define ISSI_TIMEOUT               1

#define I2C_DRIVER                 I2CD1
#define I2C1_SCL_PIN               B8
#define I2C1_SDA_PIN               B9
#define I2C1_CLOCK_SPEED           1000000

#define I2C1_SCL_PAL_MODE          1
#define I2C1_SDA_PAL_MODE          1

#define I2C1_TIMINGR_PRESC         0U
#define I2C1_TIMINGR_SCLDEL        0U
#define I2C1_TIMINGR_SDADEL        0U
#define I2C1_TIMINGR_SCLH          0U
#define I2C1_TIMINGR_SCLL          0U
#define I2C1_DUTY_CYCLE            FAST_DUTY_CYCLE_16_9

#define DRIVER_COUNT               2
#define DRIVER_1_LED_TOTAL         48
#define DRIVER_2_LED_TOTAL         (32 + 5)
#define RGB_MATRIX_LED_COUNT       (DRIVER_1_LED_TOTAL + DRIVER_2_LED_TOTAL)

#define RGB_MATRIX_DEFAULT_MODE    KICK75_DEFAULT_RGB_MATRIX_MODE
#define RGB_MATRIX_SLEEP
