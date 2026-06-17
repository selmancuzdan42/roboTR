// === RoboTR tarafından otomatik üretildi ===
const int led1 = 13;
const int motorSag_1 = 5, motorSag_2 = 6, motorSag_h = 9;
const int motorSol_1 = 7, motorSol_2 = 8, motorSol_h = 10;

void setup() {
  pinMode(led1, OUTPUT);
  pinMode(motorSag_1, OUTPUT);
  pinMode(motorSag_2, OUTPUT);
  pinMode(motorSag_h, OUTPUT);
  pinMode(motorSol_1, OUTPUT);
  pinMode(motorSol_2, OUTPUT);
  pinMode(motorSol_h, OUTPUT);
}

void loop() {
  for (int i = 0; i < 3; i++) {
    digitalWrite(led1, HIGH);
    delay(200);
    digitalWrite(led1, LOW);
    delay(200);
  }
  digitalWrite(motorSag_1, HIGH); digitalWrite(motorSag_2, LOW); analogWrite(motorSag_h, 255);
  digitalWrite(motorSol_1, HIGH); digitalWrite(motorSol_2, LOW); analogWrite(motorSol_h, 255);
  delay(1000);
  analogWrite(motorSag_h, 0);
  analogWrite(motorSol_h, 0);
}
