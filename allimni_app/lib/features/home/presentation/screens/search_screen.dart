import 'package:flutter/material.dart';
import '../../../core/theme/app_colors.dart';

class SearchScreen extends StatelessWidget {
  const SearchScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('البحث'),
      ),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            // ─── شريط البحث ───
            TextField(
              decoration: InputDecoration(
                hintText: 'ابحث عن مادة أو محاضرة...',
                prefixIcon: const Icon(Icons.search_rounded),
                suffixIcon: IconButton(
                  icon: const Icon(Icons.tune_rounded),
                  onPressed: () {},
                ),
              ),
            ),
            const SizedBox(height: 24),

            // ─── بحث سريع ───
            const Align(
              alignment: Alignment.centerRight,
              child: Text(
                'عمليات بحث شائعة',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                'الرياضيات',
                'الفيزياء',
                'البرمجة',
                'الدارات',
                'التحليل',
                'الميكانيك',
              ].map((tag) {
                return Chip(
                  label: Text(tag),
                  avatar: const Icon(Icons.search, size: 16),
                );
              }).toList(),
            ),

            const SizedBox(height: 32),

            // ─── حالة فارغة ───
            Expanded(
              child: Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.search_off_rounded, size: 64, color: AppColors.textHint),
                    const SizedBox(height: 16),
                    Text(
                      'ابحث عن مادة أو محاضرة',
                      style: TextStyle(color: AppColors.textSecondary),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
