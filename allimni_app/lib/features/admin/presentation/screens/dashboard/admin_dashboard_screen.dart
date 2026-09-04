import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../core/theme/app_colors.dart';

class AdminDashboardScreen extends StatelessWidget {
  const AdminDashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('⚙️ لوحة التحكم'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () => context.pop(),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(24),
        children: [
          // ─── إحصائيات ───
          Row(
            children: [
              Expanded(
                child: _StatCard(
                  icon: Icons.people_rounded,
                  value: '0',
                  label: 'طالب',
                  color: AppColors.primary,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _StatCard(
                  icon: Icons.menu_book_rounded,
                  value: '0',
                  label: 'مادة',
                  color: AppColors.secondary,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _StatCard(
                  icon: Icons.attach_money_rounded,
                  value: '0',
                  label: 'ل.س',
                  color: AppColors.accent,
                ),
              ),
            ],
          ),

          const SizedBox(height: 24),

          // ─── الإجراءات ───
          const Text(
            'الإجراءات',
            style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 16),

          _AdminActionTile(
            icon: Icons.add_circle_rounded,
            title: 'إضافة مادة جديدة',
            subtitle: 'رفع محتوى وتوليد محاضرات بالذكاء الاصطناعي',
            color: AppColors.primary,
            onTap: () => context.push('/admin/add-subject'),
          ),
          _AdminActionTile(
            icon: Icons.library_books_rounded,
            title: 'إدارة المواد الحالية',
            subtitle: 'تعديل وحذف المواد والمحاضرات',
            color: AppColors.secondary,
            onTap: () {},
          ),
          _AdminActionTile(
            icon: Icons.vpn_key_rounded,
            title: 'توليد أكواد تفعيل',
            subtitle: 'إنشاء وإدارة أكواد الوصول',
            color: AppColors.accent,
            onTap: () => context.push('/admin/manage-codes'),
          ),
          _AdminActionTile(
            icon: Icons.people_rounded,
            title: 'إدارة المستخدمين',
            subtitle: 'عرض وإدارة حسابات الطلاب',
            color: AppColors.info,
            onTap: () => context.push('/admin/manage-users'),
          ),
          _AdminActionTile(
            icon: Icons.smart_toy_rounded,
            title: 'إعدادات الذكاء الاصطناعي',
            subtitle: 'اختيار النموذج وتخصيص التعليمات',
            color: const Color(0xFF9333ea),
            onTap: () => context.push('/admin/ai-settings'),
          ),
          _AdminActionTile(
            icon: Icons.school_rounded,
            title: 'إدارة الكليات والأقسام',
            subtitle: 'إضافة وتعديل الهيكل الأكاديمي',
            color: AppColors.warning,
            onTap: () {},
          ),
          _AdminActionTile(
            icon: Icons.payments_rounded,
            title: 'إدارة المدفوعات',
            subtitle: 'عرض سجل العمليات المالية',
            color: AppColors.success,
            onTap: () {},
          ),
        ],
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final IconData icon;
  final String value;
  final String label;
  final Color color;

  const _StatCard({
    required this.icon,
    required this.value,
    required this.label,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: AppColors.softShadow,
      ),
      child: Column(
        children: [
          Icon(icon, color: color, size: 28),
          const SizedBox(height: 8),
          Text(
            value,
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: color,
            ),
          ),
          Text(label, style: TextStyle(fontSize: 12, color: AppColors.textSecondary)),
        ],
      ),
    );
  }
}

class _AdminActionTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final Color color;
  final VoidCallback onTap;

  const _AdminActionTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          boxShadow: AppColors.softShadow,
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: color.withOpacity(0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, color: color, size: 26),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    subtitle,
                    style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                  ),
                ],
              ),
            ),
            const Icon(Icons.arrow_forward_ios_rounded, size: 16, color: AppColors.textHint),
          ],
        ),
      ),
    );
  }
}
