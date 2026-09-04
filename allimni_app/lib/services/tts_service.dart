/// 🔊 خدمة القراءة الصوتية (Text-to-Speech)
class TTSService {
  bool _isInitialized = false;
  bool _isSpeaking = false;
  double _speed = 1.0;
  String _language = 'ar';

  /// تهيئة الخدمة
  Future<void> initialize() async {
    // في الإنتاج: تهيئة flutter_tts
    _isInitialized = true;
  }

  /// بدء القراءة
  Future<void> speak(String text) async {
    if (!_isInitialized) await initialize();
    _isSpeaking = true;
    // في الإنتاج: tts.speak(text)
  }

  /// إيقاف القراءة
  Future<void> stop() async {
    _isSpeaking = false;
    // في الإنتاج: tts.stop()
  }

  /// إيقاف مؤقت
  Future<void> pause() async {
    _isSpeaking = false;
    // في الإنتاج: tts.pause()
  }

  /// تعيين السرعة
  void setSpeed(double speed) {
    _speed = speed;
    // في الإنتاج: tts.setSpeechRate(speed)
  }

  /// تعيين اللغة
  void setLanguage(String lang) {
    _language = lang;
    // في الإنتاج: tts.setLanguage(lang)
  }

  bool get isSpeaking => _isSpeaking;
  double get speed => _speed;
}
