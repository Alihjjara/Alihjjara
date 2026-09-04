import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../core/theme/app_colors.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('حسابي'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(24),
        children: [
          // ─── ملف المستخدم ───
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              gradient: AppColors.primaryGradient,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 32,
                  backgroundColor: Colors.white.withOpacity(0.2),
                  child: const Icon(Icons.person, color: Colors.white, size: 32),
                ),
                const SizedBox(width: 16),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'الطالب',
                        style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold),
                      ),
                      SizedBox(height: 4),
                      Text(
                        'student@example.com',
                        style: TextStyle(color: Colors.white70, fontSize: 13),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 24),

          // ─── قائمة الإعدادات ───
          _SettingsTile(
            icon: Icons.library_books_rounded,
            title: 'موادي المشتراة',
            color: AppColors.primary,
            onTap: () {},
          ),
          _SettingsTile(
            icon: Icons.card_giftcard_rounded,
            title: 'تفعيل كود',
            color: AppColors.accent,
            onTap: () {},
          ),
          _SettingsTile(
            icon: Icons.dark_mode_rounded,
            title: 'الوضع الليلي',
            color: AppColors.textPrimary,
            trailing: Switch(value: false, onChanged: (v) {}),
            onTap: () {},
          ),
          _SettingsTile(
            icon: Icons.text_fields_rounded,
            title: 'حجم الخط',
            color: AppColors.secondary,
            onTap: () {},
          ),
          _SettingsTile(
            icon: Icons.language_rounded,
            title: 'اللغة',
            color: AppColors.info,
            subtitle: 'العربية',
            onTap: () {},
          ),
          _SettingsTile(
            icon: Icons.notifications_rounded,
            title: 'الإشعارات',
            color: AppColors.warning,
            trailing: Switch(value: true, onChanged: (v) {}),
            onTap: () {},
          ),
          _SettingsTile(
            icon: Icons.admin_panel_settings_rounded,
            title: 'لوحة الأدمن',
            color: AppColors.error,
            subtitle: 'خاص بالمشرفين',
            onTap: () => context.push('/admin'),
          ),
          _SettingsTile(
            icon: Icons.info_outline_rounded,
            title: 'حول التطبيق',
            color: AppColors.textSecondary,
            subtitle: 'الإصدار 1.0.0',
            onTap: () {},
          ),
          _SettingsTile(
            icon: Icons.logout_rounded,
            title: 'تسجيل الخروج',
            color: AppColors.error,
            onTap: () {
              context.go('/login');
            },
          ),
        ],
      ),
    );
  }
}

class _SettingsTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final Color color;
  final String? subtitle;
  final Widget? trailing;
  final VoidCallback onTap;

  const _SettingsTile({
    required this.icon,
    required this.title,
    required this.color,
    this.subtitle,
    this.trailing,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        margin: const EdgeInsets.only(bottom: 8),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: color.withOpacity(0.1),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(icon, color: color, size: 22),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
                  if (subtitle != null) ...[
                    const SizedBox(height: 2),
                    Text(subtitle!, style: TextStyle(fontSize: 12, color: AppColors.textSecondary)),
                  ],
                ],
              ),
            ),
            if (trailing != null)
              trailing!
            else
              const Icon(Icons.arrow_forward_ios_rounded, size: 16, color: AppColors.textHint),
          ],
        ),
      ),
    );
  }
}
