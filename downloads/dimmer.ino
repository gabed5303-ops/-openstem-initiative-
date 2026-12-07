// OpenSTEM Initiative: ESP32 LED dimmer
// Wiring: potentiometer outer legs to 3V3 and GND (not 5 V), middle leg to GPIO 34.
//         GPIO 18 -> 330 ohm resistor -> LED -> GND.
// Needs Arduino-ESP32 core 3.0 or newer (uses ledcAttach). Not yet tested on every board.

const int KNOB_PIN = 34;   // ADC1, input only
const int LED_PIN = 18;

void setup() {
  Serial.begin(115200);
  ledcAttach(LED_PIN, 5000, 8);  // 5 kHz, 8-bit resolution
}

void loop() {
  int raw = analogRead(KNOB_PIN);  // 0 to 4095 by default
  int duty = map(raw, 0, 4095, 0, 255);
  ledcWrite(LED_PIN, duty);
  Serial.println(raw);
  delay(50);
}
