// H70 (E15-1): the chat mic's ears. Apple's speech recognition, on-device only: no audio leaves the Mac.
// main.cjs builds this once with swiftc (Info.plist embedded, so macOS can show why it asks) and runs it:
//   botracer-mic status            -> {"microphone":"granted|denied|unknown","speech":"..."}
//   botracer-mic ask               -> asks macOS for both (once), then prints the same
//   botracer-mic locales           -> {"dictation":[...],"available":[...]}  (available = can run on-device)
//   botracer-mic listen <locale>   -> one JSON line per update: {"text":"…","final":false}, then {"end":true}
//                                     or {"error":"…"}; a "stop" line (or end of stdin) stops listening.
import AVFoundation
import Foundation
import Speech

func out(_ o: [String: Any]) {
  guard let d = try? JSONSerialization.data(withJSONObject: o) else { return }
  FileHandle.standardOutput.write(d)
  FileHandle.standardOutput.write(Data([0x0A]))
}

func micStatus() -> String {
  switch AVCaptureDevice.authorizationStatus(for: .audio) {
  case .authorized: return "granted"
  case .denied, .restricted: return "denied"
  default: return "unknown"
  }
}

func speechStatus() -> String {
  switch SFSpeechRecognizer.authorizationStatus() {
  case .authorized: return "granted"
  case .denied, .restricted: return "denied"
  default: return "unknown"
  }
}

func status() -> [String: Any] { ["microphone": micStatus(), "speech": speechStatus()] }

// Waits for macOS's answers while keeping the main run loop turning (the prompts need it).
func wait(_ done: () -> Bool, seconds: Double = 120) {
  let until = Date().addingTimeInterval(seconds)
  while !done() && Date() < until { RunLoop.main.run(until: Date().addingTimeInterval(0.05)) }
}

func ask() {
  var micDone = micStatus() != "unknown"
  if !micDone { AVCaptureDevice.requestAccess(for: .audio) { _ in micDone = true } }
  wait { micDone }
  var speechDone = speechStatus() != "unknown"
  if !speechDone { SFSpeechRecognizer.requestAuthorization { _ in speechDone = true } }
  wait { speechDone }
  out(status())
}

// The Mac's dictation language first (System Settings → Keyboard → Dictation), then its preferred languages.
func locales() {
  var dictation: [String] = []
  if let d = UserDefaults(suiteName: "com.apple.speech.recognition.AppleSpeechRecognition.prefs")?
    .string(forKey: "DictationIMLocaleIdentifier") { dictation.append(d) }
  dictation += Locale.preferredLanguages
  let available = SFSpeechRecognizer.supportedLocales()
    .filter { SFSpeechRecognizer(locale: $0)?.supportsOnDeviceRecognition == true }
    .map { $0.identifier.replacingOccurrences(of: "_", with: "-") }
    .sorted()
  out(["dictation": dictation, "available": available])
}

var finished = false
func finish(_ o: [String: Any]) {
  if finished { return }
  finished = true
  out(o)
  exit(0)
}

func listen(_ id: String) {
  guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: id)), recognizer.isAvailable else {
    finish(["error": "Speech recognition for \(id) is not available on this Mac."]); return
  }
  guard recognizer.supportsOnDeviceRecognition else {
    finish(["error": "Speech recognition for \(id) cannot run on this Mac without the internet."]); return
  }
  let request = SFSpeechAudioBufferRecognitionRequest()
  request.requiresOnDeviceRecognition = true   // never send audio to Apple's servers
  request.shouldReportPartialResults = true

  let engine = AVAudioEngine()
  let input = engine.inputNode
  input.installTap(onBus: 0, bufferSize: 1024, format: input.outputFormat(forBus: 0)) { buffer, _ in
    request.append(buffer)
  }
  engine.prepare()
  do { try engine.start() } catch {
    finish(["error": "The microphone could not start."]); return
  }

  var heard = ""
  var stopping = false
  let task = recognizer.recognitionTask(with: request) { result, error in
    if let r = result {
      heard = r.bestTranscription.formattedString
      out(["text": heard, "final": r.isFinal])
      if r.isFinal { finish(["end": true]) }
    }
    // "No speech" after a stop, or any end once words were heard, is just the end.
    if error != nil { finish(stopping || !heard.isEmpty ? ["end": true] : ["error": "Listening stopped."]) }
  }

  func stop() {
    if stopping { return }
    stopping = true
    engine.stop()
    input.removeTap(onBus: 0)
    request.endAudio()
    // The last words arrive as a final result; if none comes, end anyway.
    DispatchQueue.main.asyncAfter(deadline: .now() + 3) { task.finish(); finish(["end": true]) }
  }

  DispatchQueue.global().async {
    while let line = readLine() { if line.trimmingCharacters(in: .whitespaces) == "stop" { break } }
    DispatchQueue.main.async { stop() }
  }
  signal(SIGTERM, SIG_IGN)
  let term = DispatchSource.makeSignalSource(signal: SIGTERM, queue: .main)
  term.setEventHandler { stop() }
  term.resume()
  RunLoop.main.run()
}

let args = CommandLine.arguments
switch args.count > 1 ? args[1] : "" {
case "status": out(status())
case "ask": ask()
case "locales": locales()
case "listen": listen(args.count > 2 ? args[2] : "en-US")
default:
  FileHandle.standardError.write("usage: botracer-mic status|ask|locales|listen <locale>\n".data(using: .utf8)!)
  exit(2)
}
