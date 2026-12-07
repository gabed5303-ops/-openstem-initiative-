// OpenSTEM Initiative: ESP32 web-controlled light
// Wiring: GPIO 18 -> 330 ohm resistor -> LED -> GND.
// Fill in your own Wi-Fi details. Never share a copy that contains your password.
// No sign-in or encryption: use only on a network you are allowed to use.
// Not yet tested on every board.

#include <WiFi.h>
#include <WebServer.h>

const char* WIFI_NAME = "your-network-name";
const char* WIFI_PASSWORD = "your-network-password";
const int LED_PIN = 18;

WebServer server(80);
bool ledOn = false;

void showPage() {
  String page = "<!doctype html><meta name=viewport content='width=device-width'>";
  page += "<h1>ESP32 light</h1><p>The LED is ";
  page += ledOn ? "on" : "off";
  page += ".</p><form method=post action=/toggle><button>Toggle</button></form>";
  server.send(200, "text/html", page);
}

void toggle() {
  ledOn = !ledOn;
  digitalWrite(LED_PIN, ledOn);
  server.sendHeader("Location", "/");
  server.send(303);
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_NAME, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
  Serial.print("Open http://");
  Serial.println(WiFi.localIP());

  server.on("/", HTTP_GET, showPage);
  server.on("/toggle", HTTP_POST, toggle);
  server.begin();
}

void loop() {
  server.handleClient();
}
