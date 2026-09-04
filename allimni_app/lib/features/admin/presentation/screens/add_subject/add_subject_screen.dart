import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/constants/app_data.dart';

/// ➕ شاشة إضافة مادة جديدة (أدمن)
class AddSubjectScreen extends StatefulWidget {
  const AddSubjectScreen({super.key});

  @override
  State<AddSubjectScreen> createState() => _AddSubjectScreenState();
}

class _AddSubjectScreenState extends State<AddSubjectScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _codeController = TextEditingController();
  final _professorController = TextEditingController();
  final _priceController = TextEditingController();

  String? _selectedFaculty;
  String? _selectedDepartment;
  int _selectedYear = 1;
  bool _generateSummaries = true;
  bool _generateQuizzes = true;
  bool _generateAudio = true;

  final List<String> _uploadedFiles = [];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('إضافة مادة جديدة'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () => context.pop(),
        ),
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            // ─── معلومات المادة ───
            const Text(
              '📚 معلومات المادة',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 16),

            TextFormField(
              controller: _nameController,
              decoration: const InputDecoration(
                labelText: 'اسم المادة *',
                prefixIcon: Icon(Icons.menu_book_rounded),
              ),
              validator: (v) => v == null || v.isEmpty ? 'أدخل اسم المادة' : null,
            ),
            const SizedBox(height: 12),

            TextFormField(
              controller: _codeController,
              decoration: const InputDecoration(
                labelText: 'رمز المادة',
                prefixIcon: Icon(Icons.tag_rounded),
              ),
            ),
            const SizedBox(height: 12),

            TextFormField(
              controller: _professorController,
              decoration: const InputDecoration(
                labelText: 'اسم الأستاذ',
                prefixIcon: Icon(Icons.person_rounded),
              ),
            ),
            const SizedBox(height: 16),

            // اختيار الكلية
            DropdownButtonFormField<String>(
              decoration: const InputDecoration(
                labelText: 'الكلية *',
                prefixIcon: Icon(Icons.school_rounded),
              ),
              items: AppData.faculties
                  .map((f) => DropdownMenuItem(value: f.id, child: Text(f.name)))
                  .toList(),
              onChanged: (v) => setState(() {
                _selectedFaculty = v;
                _selectedDepartment = null;
              }),
              validator: (v) => v == null ? 'اختر الكلية' : null,
            ),
            const SizedBox(height: 12),

            // اختيار القسم
            if (_selectedFaculty != null)
              DropdownButtonFormField<String>(
                decoration: const InputDecoration(
                  labelText: 'القسم *',
                  prefixIcon: Icon(Icons.account_tree_rounded),
                ),
                items: AppData.getDepartmentsForFaculty(_selectedFaculty!)
                    .map((d) => DropdownMenuItem(value: d.id, child: Text(d.name)))
                    .toList(),
                onChanged: (v) => setState(() => _selectedDepartment = v),
                validator: (v) => v == null ? 'اختر القسم' : null,
              ),
            const SizedBox(height: 12),

            // السنة
            const Text('السنة الدراسية', style: TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 8),
            Row(
              children: List.generate(5, (i) {
                return Expanded(
                  child: Padding(
                    padding: const EdgeInsets.all(4),
                    child: InkWell(
                      onTap: () => setState(() => _selectedYear = i + 1),
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        decoration: BoxDecoration(
                          color: _selectedYear == i + 1
                              ? AppColors.primary
                              : AppColors.surfaceVariant,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Center(
                          child: Text(
                            '${i + 1}',
                            style: TextStyle(
                              color: _selectedYear == i + 1 ? Colors.white : AppColors.textPrimary,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              }),
            ),
            const SizedBox(height: 12),

            // السعر
            TextFormField(
              controller: _priceController,
              keyboardType: TextInputType.number,
              textDirection: TextDirection.ltr,
              decoration: const InputDecoration(
                labelText: 'السعر (ل.س)',
                prefixIcon: Icon(Icons.attach_money_rounded),
                hintText: '5000',
              ),
            ),

            const SizedBox(height: 32),

            // ─── رفع المحتوى الخام ───
            const Text(
              '📎 رفع المحتوى الخام',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Text(
              'ارفع ملفات PDF أو صور أو نصوص المادة الخام',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 13),
            ),
            const SizedBox(height: 16),

            // منطقة الرفع
            InkWell(
              onTap: () {
                // محاكاة رفع ملف
                setState(() {
                  _uploadedFiles.add('مادة_${_uploadedFiles.length + 1}.pdf');
                });
              },
              child: Container(
                padding: const EdgeInsets.all(32),
                decoration: BoxDecoration(
                  border: Border.all(color: AppColors.primary, width: 2, strokeAlign: BorderSide.strokeAlignInside),
                  borderRadius: BorderRadius.circular(16),
                  color: AppColors.primary.withOpacity(0.03),
                ),
                child: Column(
                  children: [
                    const Icon(Icons.cloud_upload_rounded, size: 48, color: AppColors.primary),
                    const SizedBox(height: 8),
                    const Text('اضغط لرفع الملفات', style: TextStyle(fontWeight: FontWeight.w600)),
                    Text(
                      'PDF, صور, نص',
                      style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
                    ),
                  ],
                ),
              ),
            ),

            // قائمة الملفات المرفوعة
            if (_uploadedFiles.isNotEmpty) ...[
              const SizedBox(height: 16),
              ..._uploadedFiles.map((file) => Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppColors.success.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.insert_drive_file_rounded, color: AppColors.success, size: 20),
                        const SizedBox(width: 8),
                        Expanded(child: Text(file, style: const TextStyle(fontSize: 13))),
                        const Icon(Icons.check_circle_rounded, color: AppColors.success, size: 20),
                        IconButton(
                          icon: const Icon(Icons.close_rounded, size: 18),
                          onPressed: () => setState(() => _uploadedFiles.remove(file)),
                        ),
                      ],
                    ),
                  )),
            ],

            const SizedBox(height: 32),

            // ─── إعدادات المعالجة بالذكاء الاصطناعي ───
            const Text(
              '🤖 إعدادات المعالجة',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 16),

            SwitchListTile(
              title: const Text('توليد ملخصات لكل محاضرة'),
              subtitle: const Text('AI سيولد ملخص تلقائي'),
              value: _generateSummaries,
              activeColor: AppColors.primary,
              onChanged: (v) => setState(() => _generateSummaries = v),
            ),
            SwitchListTile(
              title: const Text('توليد أسئلة ودورات'),
              subtitle: const Text('AI سيولد أسئلة بنمط الدكتور'),
              value: _generateQuizzes,
              activeColor: AppColors.primary,
              onChanged: (v) => setState(() => _generateQuizzes = v),
            ),
            SwitchListTile(
              title: const Text('توليد قراءة صوتية'),
              subtitle: const Text('TTS لكل محاضرة'),
              value: _generateAudio,
              activeColor: AppColors.primary,
              onChanged: (v) => setState(() => _generateAudio = v),
            ),

            const SizedBox(height: 32),

            // ─── زر المعالجة ───
            SizedBox(
              width: double.infinity,
              height: 56,
              child: ElevatedButton.icon(
                onPressed: _uploadedFiles.isEmpty
                    ? null
                    : () {
                        if (_formKey.currentState!.validate()) {
                          _showProcessingDialog(context);
                        }
                      },
                icon: const Icon(Icons.auto_awesome_rounded),
                label: const Text('بدء المعالجة بالذكاء الاصطناعي', style: TextStyle(fontSize: 15)),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: Colors.white,
                ),
              ),
            ),
            const SizedBox(height: 32),
          ],
        ),
      ),
    );
  }

  void _showProcessingDialog(BuildContext context) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(
              width: 60,
              height: 60,
              child: CircularProgressIndicator(strokeWidth: 3),
            ),
            const SizedBox(height: 20),
            const Text(
              'جاري المعالجة...',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Text(
              'الذكاء الاصطناعي يحلل المادة ويولّد المحاضرات',
              textAlign: TextAlign.center,
              style: TextStyle(color: AppColors.textSecondary, fontSize: 13),
            ),
          ],
        ),
      ),
    );

    // محاكاة انتهاء المعالجة
    Future.delayed(const Duration(seconds: 3), () {
      if (context.mounted) {
        Navigator.pop(context);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Row(
              children: [
                Icon(Icons.check_circle_rounded, color: Colors.white),
                SizedBox(width: 8),
                Text('تمت المعالجة بنجاح! ✅'),
              ],
            ),
            backgroundColor: AppColors.success,
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
        );
      }
    });
  }

  @override
  void dispose() {
    _nameController.dispose();
    _codeController.dispose();
    _professorController.dispose();
    _priceController.dispose();
    super.dispose();
  }
}
