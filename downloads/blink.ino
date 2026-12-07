// OpenSTEM Initiative: ESP32 blink
// Board: original ESP32 development board. Change LED_PIN if needed.
// Without a built-in LED: GPIO 2 -> 330 ohm resistor -> LED -> GND.
// Written for Arduino-ESP32 core 3.x and 4.x. Not yet tested on every board.

const int LED_PIN = 2;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(115200);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED on");
  delay(500);
  digitalWrite(LED_PIN, LOW);
  Serial.println("LED off");
  delay(500);
}
