// OpenSTEM Initiative: ESP32 button input
// Wiring: button between GPIO 4 and GND.
//         GPIO 18 -> 330 ohm resistor -> LED -> GND.
// Not yet tested on every board.

const int BUTTON_PIN = 4;
const int LED_PIN = 18;

void setup() {
  pinMode(BUTTON_PIN, INPUT_PULLUP);  // reads HIGH until pressed
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  bool pressed = digitalRead(BUTTON_PIN) == LOW;
  digitalWrite(LED_PIN, pressed ? HIGH : LOW);
  delay(10);
}
