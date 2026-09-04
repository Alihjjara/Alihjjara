import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'app_router.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/presentation/cubit/auth_cubit.dart';
import 'features/faculty/presentation/cubit/faculty_cubit.dart';
import 'features/lecture/presentation/widgets/ai_chat/ai_chat_cubit.dart';
import 'features/payment/presentation/cubit/payment_cubit.dart';
import 'features/admin/presentation/cubit/admin_cubit.dart';
import 'services/ai_service.dart';
import 'services/tts_service.dart';
import 'services/auth_service.dart';

class AllimniApp extends StatelessWidget {
  final AuthService authService;
  final AIService aiService;
  final TTSService ttsService;

  const AllimniApp({
    super.key,
    required this.authService,
    required this.aiService,
    required this.ttsService,
  });

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider(
          create: (_) => AuthCubit(authService: authService)..checkAuthStatus(),
        ),
        BlocProvider(
          create: (_) => FacultyCubit(),
        ),
        BlocProvider(
          create: (_) => AIChatCubit(aiService: aiService),
        ),
        BlocProvider(
          create: (_) => PaymentCubit(),
        ),
        BlocProvider(
          create: (_) => AdminCubit(),
        ),
      ],
      child: MaterialApp.router(
        title: 'علّمني',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.lightTheme,
        darkTheme: AppTheme.darkTheme,
        themeMode: ThemeMode.light,
        locale: const Locale('ar'),
        supportedLocales: const [
          Locale('ar'),
          Locale('en'),
        ],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        routerConfig: AppRouter.router,
      ),
    );
  }
}
