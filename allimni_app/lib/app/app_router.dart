import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../features/auth/presentation/screens/login_screen.dart';
import '../features/auth/presentation/screens/register_screen.dart';
import '../features/auth/presentation/screens/onboarding_screen.dart';
import '../features/auth/presentation/screens/splash_screen.dart';
import '../features/home/presentation/screens/home_screen.dart';
import '../features/faculty/presentation/screens/faculty_screen.dart';
import '../features/department/presentation/screens/department_screen.dart';
import '../features/subject/presentation/screens/year_subjects_screen.dart';
import '../features/subject/presentation/screens/subject_detail_screen.dart';
import '../features/lecture/presentation/screens/lecture_screen.dart';
import '../features/chat/presentation/screens/chat_screen.dart';
import '../features/chat/presentation/screens/chat_room_screen.dart';
import '../features/payment/presentation/screens/payment_screen.dart';
import '../features/admin/presentation/screens/dashboard/admin_dashboard_screen.dart';
import '../features/admin/presentation/screens/add_subject/add_subject_screen.dart';
import '../features/admin/presentation/screens/manage_codes/manage_codes_screen.dart';
import '../features/admin/presentation/screens/manage_users/manage_users_screen.dart';
import '../features/admin/presentation/screens/ai_settings/ai_settings_screen.dart';
import '../features/settings/presentation/screens/settings_screen.dart';
import '../features/home/presentation/screens/search_screen.dart';
import '../core/widgets/main_shell.dart';

class AppRouter {
  static final GoRouter router = GoRouter(
    initialLocation: '/splash',
    routes: [
      // شاشة البداية
      GoRoute(
        path: '/splash',
        builder: (context, state) => const SplashScreen(),
      ),

      // Onboarding
      GoRoute(
        path: '/onboarding',
        builder: (context, state) => const OnboardingScreen(),
      ),

      // المصادقة
      GoRoute(
        path: '/login',
        builder: (context, state) => const LoginScreen(),
      ),
      GoRoute(
        path: '/register',
        builder: (context, state) => const RegisterScreen(),
      ),

      // Shell الرئيسي (مع Bottom Navigation)
      ShellRoute(
        builder: (context, state, child) => MainShell(child: child),
        routes: [
          GoRoute(
            path: '/home',
            builder: (context, state) => const HomeScreen(),
          ),
          GoRoute(
            path: '/search',
            builder: (context, state) => const SearchScreen(),
          ),
          GoRoute(
            path: '/chat',
            builder: (context, state) => const ChatScreen(),
          ),
          GoRoute(
            path: '/profile',
            builder: (context, state) => const SettingsScreen(),
          ),
        ],
      ),

      // الكلية
      GoRoute(
        path: '/faculty/:facultyId',
        builder: (context, state) => FacultyScreen(
          facultyId: state.pathParameters['facultyId']!,
        ),
      ),

      // القسم
      GoRoute(
        path: '/department/:departmentId',
        builder: (context, state) => DepartmentScreen(
          departmentId: state.pathParameters['departmentId']!,
        ),
      ),

      // مواد السنة
      GoRoute(
        path: '/year/:yearId/subjects',
        builder: (context, state) => YearSubjectsScreen(
          yearId: state.pathParameters['yearId']!,
        ),
      ),

      // تفاصيل المادة
      GoRoute(
        path: '/subject/:subjectId',
        builder: (context, state) => SubjectDetailScreen(
          subjectId: state.pathParameters['subjectId']!,
        ),
      ),

      // المحاضرة (الشاشة الأهم)
      GoRoute(
        path: '/lecture/:lectureId',
        builder: (context, state) => LectureScreen(
          lectureId: state.pathParameters['lectureId']!,
        ),
      ),

      // الدفع
      GoRoute(
        path: '/payment/:subjectId',
        builder: (context, state) => PaymentScreen(
          subjectId: state.pathParameters['subjectId']!,
        ),
      ),

      // غرفة دردشة
      GoRoute(
        path: '/chat/room/:roomId',
        builder: (context, state) => ChatRoomScreen(
          roomId: state.pathParameters['roomId']!,
        ),
      ),

      // الأدمن
      GoRoute(
        path: '/admin',
        builder: (context, state) => const AdminDashboardScreen(),
      ),
      GoRoute(
        path: '/admin/add-subject',
        builder: (context, state) => const AddSubjectScreen(),
      ),
      GoRoute(
        path: '/admin/manage-codes',
        builder: (context, state) => const ManageCodesScreen(),
      ),
      GoRoute(
        path: '/admin/manage-users',
        builder: (context, state) => const ManageUsersScreen(),
      ),
      GoRoute(
        path: '/admin/ai-settings',
        builder: (context, state) => const AISettingsScreen(),
      ),

      // الإعدادات
      GoRoute(
        path: '/settings',
        builder: (context, state) => const SettingsScreen(),
      ),
    ],
  );
}
