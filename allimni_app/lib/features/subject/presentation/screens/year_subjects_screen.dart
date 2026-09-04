import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../core/theme/app_colors.dart';
import '../../subject/domain/models/subject_model.dart';

class YearSubjectsScreen extends StatelessWidget {
  final String yearId;

  const YearSubjectsScreen({super.key, required this.yearId});

  @override
  Widget build(BuildContext context) {
    // استخراج رقم السنة من الـ ID
    final yearNum = yearId.split('_y').last;

    // قائمة المواد (ستأتي من قاعدة البيانات لاحقاً)
    final subjects = <SubjectModel>[];

    return Scaffold(
      appBar: AppBar(
        title: Text('السنة $yearNum'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () => context.pop(),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.card_giftcard_rounded),
            onPressed: () => _showActivateCodeDialog(context),
          ),
        ],
      ),
      body: subjects.isEmpty
          ? _EmptyState(yearNum: yearNum)
          : ListView(
              padding: const EdgeInsets.all(24),
              children: [
                // ─── باقة السنة ───
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    gradient: AppColors.accentGradient,
                    borderRadius: BorderRadius.circular(20),
                    boxShadow: AppColors.mediumShadow,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Icon(Icons.local_offer_rounded, color: Colors.white, size: 28),
                      const SizedBox(height: 12),
                      const Text(
                        'باقة السنة الكاملة',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'احصل على كل مواد السنة بخصم خاص',
                        style: TextStyle(
                          color: Colors.white.withOpacity(0.9),
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),

                // ─── المواد ───
                const Text(
                  'المواد الدراسية',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 16),

                ...subjects.map((subject) => _SubjectCard(
                      subject: subject,
                      onTap: () => context.push('/subject/${subject.id}'),
                    )),
              ],
            ),
    );
  }

  void _showActivateCodeDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
        ),
        title: const Text('تفعيل كود'),
        content: TextField(
          decoration: InputDecoration(
            hintText: 'أدخل كود التفعيل',
            prefixIcon: const Icon(Icons.vpn_key_rounded),
          ),
          textAlign: TextAlign.center,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('إلغاء'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              // TODO: تفعيل الكود
            },
            child: const Text('تفعيل'),
          ),
        ],
      ),
    );
  }
}

class _EmptyState extends StatelessWidget {
  final String yearNum;

  const _EmptyState({required this.yearNum});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: AppColors.primary.withOpacity(0.1),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.menu_book_rounded,
                size: 64,
                color: AppColors.primary,
              ),
            ),
            const SizedBox(height: 24),
            Text(
              'مواد السنة $yearNum',
              style: const TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 12),
            Text(
              'سيتم إضافة المواد قريباً من قبل إدارة التطبيق',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 14,
                color: AppColors.textSecondary,
                height: 1.5,
              ),
            ),
            const SizedBox(height: 32),
            ElevatedButton.icon(
              onPressed: () {},
              icon: const Icon(Icons.card_giftcard_rounded),
              label: const Text('تفعيل كود'),
            ),
          ],
        ),
      ),
    );
  }
}

class _SubjectCard extends StatelessWidget {
  final SubjectModel subject;
  final VoidCallback onTap;

  const _SubjectCard({required this.subject, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: subject.isUnlocked ? onTap : () => context.push('/payment/${subject.id}'),
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            boxShadow: AppColors.softShadow,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      subject.name,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  if (!subject.isUnlocked)
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: AppColors.accent.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Icon(
                        Icons.lock_rounded,
                        size: 18,
                        color: AppColors.accent,
                      ),
                    ),
                ],
              ),
              if (subject.professor != null) ...[
                const SizedBox(height: 4),
                Text(
                  'د. ${subject.professor}',
                  style: TextStyle(
                    fontSize: 12,
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
              if (subject.price != null && !subject.isUnlocked) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: AppColors.primary.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    '${subject.price!.toStringAsFixed(0)} ل.س',
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: AppColors.primary,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
