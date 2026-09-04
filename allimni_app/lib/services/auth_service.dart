import '../features/auth/domain/models/user_model.dart';

/// 🔐 خدمة المصادقة
class AuthService {
  UserModel? _currentUser;

  /// تسجيل الدخول
  Future<UserModel?> login({
    required String email,
    required String password,
  }) async {
    // محاكاة
    await Future.delayed(const Duration(seconds: 1));

    _currentUser = UserModel(
      id: 'user_1',
      name: 'طالب',
      email: email,
      isAdmin: email == 'admin@allimni.com',
      createdAt: DateTime.now(),
    );

    return _currentUser;
  }

  /// إنشاء حساب
  Future<UserModel?> register({
    required String name,
    required String email,
    required String password,
    String? facultyId,
    String? departmentId,
    int? year,
  }) async {
    await Future.delayed(const Duration(seconds: 1));

    _currentUser = UserModel(
      id: 'user_${DateTime.now().millisecondsSinceEpoch}',
      name: name,
      email: email,
      facultyId: facultyId,
      departmentId: departmentId,
      year: year,
      createdAt: DateTime.now(),
    );

    return _currentUser;
  }

  /// تسجيل الخروج
  Future<void> logout() async {
    _currentUser = null;
  }

  /// التحقق من حالة تسجيل الدخول
  Future<UserModel?> getCurrentUser() async {
    return _currentUser;
  }

  /// تفعيل كود
  Future<bool> activateCode(String code, String userId) async {
    await Future.delayed(const Duration(seconds: 1));
    return code.startsWith('ALM-');
  }

  bool get isLoggedIn => _currentUser != null;
  UserModel? get currentUser => _currentUser;
}
