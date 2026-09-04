import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'dart:math';
import '../../../core/theme/app_colors.dart';

/// 🎟️ شاشة إدارة أكواد التفعيل
class ManageCodesScreen extends StatefulWidget {
  const ManageCodesScreen({super.key});

  @override
  State<ManageCodesScreen> createState() => _ManageCodesScreenState();
}

class _ManageCodesScreenState extends State<ManageCodesScreen> {
  int _codeCount = 5;
  int _expiryDays = 30;
  String? _selectedSubject;

  final List<_ActivationCode> _codes = [];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('توليد أكواد تفعيل'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () => context.pop(),
        ),
        actions: [
          if (_codes.isNotEmpty)
            IconButton(
              icon: const Icon(Icons.copy_all_rounded),
              tooltip: 'نسخ كل الأكواد',
              onPressed: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('تم نسخ جميع الأكواد! 📋'),
                    behavior: SnackBarBehavior.floating,
                  ),
                );
              },
            ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(24),
        children: [
          // ─── نموذج التوليد ───
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              boxShadow: AppColors.softShadow,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'توليد أكواد جديدة',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 16),

                // المادة
                DropdownButtonFormField<String>(
                  decoration: const InputDecoration(
                    labelText: 'المادة',
                    prefixIcon: Icon(Icons.menu_book_rounded),
                  ),
                  items: const [
                    DropdownMenuItem(value: 'math1', child: Text('الرياضيات 1')),
                    DropdownMenuItem(value: 'physics', child: Text('الفيزياء')),
                    DropdownMenuItem(value: 'prog1', child: Text('البرمجة 1')),
                  ],
                  onChanged: (v) => setState(() => _selectedSubject = v),
                ),
                const SizedBox(height: 12),

                // عدد الأكواد
                Row(
                  children: [
                    const Text('عدد الأكواد: '),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Slider(
                        value: _codeCount.toDouble(),
                        min: 1,
                        max: 50,
                        divisions: 49,
                        label: '$_codeCount',
                        activeColor: AppColors.primary,
                        onChanged: (v) => setState(() => _codeCount = v.toInt()),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: AppColors.primary.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        '$_codeCount',
                        style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.primary),
                      ),
                    ),
                  ],
                ),

                // مدة الصلاحية
                Row(
                  children: [
                    const Text('مدة الصلاحية: '),
                    const SizedBox(width: 16),
                    Expanded(
                      child: DropdownButtonFormField<int>(
                        value: _expiryDays,
                        decoration: const InputDecoration(
                          prefixIcon: Icon(Icons.calendar_today_rounded),
                        ),
                        items: const [
                          DropdownMenuItem(value: 7, child: Text('7 أيام')),
                          DropdownMenuItem(value: 30, child: Text('30 يوم')),
                          DropdownMenuItem(value: 90, child: Text('90 يوم')),
                          DropdownMenuItem(value: 365, child: Text('سنة')),
                        ],
                        onChanged: (v) => setState(() => _expiryDays = v ?? 30),
                      ),
                    ),
                  ],
                ),

                const SizedBox(height: 16),

                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    onPressed: _generateCodes,
                    icon: const Icon(Icons.add_rounded),
                    label: const Text('توليد أكواد'),
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 24),

          // ─── قائمة الأكواد ───
          if (_codes.isNotEmpty) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'الأكواد المولّدة (${_codes.length})',
                  style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                TextButton.icon(
                  onPressed: () {},
                  icon: const Icon(Icons.download_rounded, size: 18),
                  label: const Text('تصدير CSV'),
                ),
              ],
            ),
            const SizedBox(height: 12),

            ..._codes.map((code) => Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: code.isUsed ? AppColors.success.withOpacity(0.3) : AppColors.divider,
                    ),
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: code.isUsed
                              ? AppColors.success.withOpacity(0.1)
                              : AppColors.accent.withOpacity(0.1),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Icon(
                          code.isUsed ? Icons.check_circle_rounded : Icons.vpn_key_rounded,
                          color: code.isUsed ? AppColors.success : AppColors.accent,
                          size: 20,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              code.code,
                              style: const TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 15,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            Text(
                              code.isUsed
                                  ? 'مستخدم بواسطة: ${code.usedBy ?? ""}'
                                  : 'غير مستخدم',
                              style: TextStyle(
                                fontSize: 11,
                                color: code.isUsed ? AppColors.success : AppColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (!code.isUsed)
                        IconButton(
                          icon: const Icon(Icons.copy_rounded, size: 18),
                          onPressed: () {},
                        ),
                    ],
                  ),
                )),
          ],

          // حالة فارغة
          if (_codes.isEmpty)
            Container(
              margin: const EdgeInsets.only(top: 24),
              padding: const EdgeInsets.all(32),
              decoration: BoxDecoration(
                color: AppColors.surfaceVariant,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                children: [
                  Icon(Icons.vpn_key_off_rounded, size: 48, color: AppColors.textHint),
                  const SizedBox(height: 12),
                  Text(
                    'لم يتم توليد أكواد بعد',
                    style: TextStyle(color: AppColors.textSecondary),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  void _generateCodes() {
    final random = Random();
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

    setState(() {
      for (int i = 0; i < _codeCount; i++) {
        final part1 = List.generate(4, (_) => chars[random.nextInt(chars.length)]).join();
        final part2 = List.generate(4, (_) => chars[random.nextInt(chars.length)]).join();
        _codes.add(_ActivationCode(
          code: 'ALM-$part1-$part2',
          isUsed: false,
        ));
      }
    });

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('تم توليد $_codeCount كود بنجاح! 🎟️'),
        backgroundColor: AppColors.success,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }
}

class _ActivationCode {
  final String code;
  final bool isUsed;
  final String? usedBy;
  final DateTime createdAt;

  _ActivationCode({
    required this.code,
    required this.isUsed,
    this.usedBy,
  }) : createdAt = DateTime.now();
}
