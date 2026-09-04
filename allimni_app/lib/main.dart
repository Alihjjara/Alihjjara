import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:hive_flutter/hive_flutter.dart';

import 'app/app.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/presentation/cubit/auth_cubit.dart';
import 'features/faculty/presentation/cubit/faculty_cubit.dart';
import 'features/lecture/presentation/widgets/ai_chat/ai_chat_cubit.dart';
import 'features/payment/presentation/cubit/payment_cubit.dart';
import 'features/admin/presentation/cubit/admin_cubit.dart';
import 'services/ai_service.dart';
import 'services/tts_service.dart';
import 'services/auth_service.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // تهيئة Hive للتخزين المحلي
  await Hive.initFlutter();

  // قفل الاتجاه العمودي
  await SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);

  // شريط الحالة
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.dark,
    ),
  );

  // تهيئة الخدمات
  final authService = AuthService();
  final aiService = AIService();
  final ttsService = TTSService();

  runApp(
    AllimniApp(
      authService: authService,
      aiService: aiService,
      ttsService: ttsService,
    ),
  );
}
