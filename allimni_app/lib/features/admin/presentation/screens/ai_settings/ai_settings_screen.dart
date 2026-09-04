import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../core/theme/app_colors.dart';

/// 🤖 شاشة إعدادات الذكاء الاصطناعي
class AISettingsScreen extends StatefulWidget {
  const AISettingsScreen({super.key});

  @override
  State<AISettingsScreen> createState() => _AISettingsScreenState();
}

class _AISettingsScreenState extends State<AISettingsScreen> {
  String _selectedModel = 'gpt4';
  String _processingPrompt = '''أنت محلل محتوى تعليمي متخصص.
قم بتحويل المادة الخام إلى محاضرات منظمة ومفهومة.

التعليمات:
1. قسّم المادة إلى محاضرات حسب المواضيع
2. كل محاضرة يجب أن تحتوي: مقدمة، شرح مفصل، أمثلة، نقاط مهمة
3. استخدم اللغة العربية بشكل أساسي
4. دعم المصطلحات الإنجليزية عند الحاجة
5. تنسيق المعادلات الرياضية بشكل واضح
6. إضافة ملخص في نهاية كل محاضرة''';

  String _chatPrompt = '''أنت مساعد تعليمي لطلاب جامعة حلب.
سياقك هو المحاضرة الحالية.

التعليمات:
1. أجب بالعربية مع المصطلحات الإنجليزية عند الحاجة
2. اشرح بأسلوب مبسط ومفهوم
3. استخدم أمثلة من المادة
4. راعِ نمط أسئلة الدورات
5. كن مشجعاً ومحفزاً''';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('إعدادات الذكاء الاصطناعي'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () => context.pop(),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(24),
        children: [
          // ─── اختيار النموذج ───
          const Text(
            '🧠 النموذج المستخدم',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 12),

          _ModelCard(
            name: 'OpenAI GPT-4o',
            description: 'جودة عالية - مناسب للمعالجة والمحادثة',
            icon: '🟢',
            isSelected: _selectedModel == 'gpt4',
            onTap: () => setState(() => _selectedModel = 'gpt4'),
          ),
          _ModelCard(
            name: 'Google Gemini Pro',
            description: 'جيد مع اللغة العربية',
            icon: '🔵',
            isSelected: _selectedModel == 'gemini',
            onTap: () => setState(() => _selectedModel = 'gemini'),
          ),
          _ModelCard(
            name: 'Claude (Anthropic)',
            description: 'ممتاز في الشرح المفصل',
            icon: '🟣',
            isSelected: _selectedModel == 'claude',
            onTap: () => setState(() => _selectedModel = 'claude'),
          ),

          const SizedBox(height: 24),

          // ─── مفتاح API ───
          const Text(
            '🔑 مفتاح API',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 12),
          TextField(
            obscureText: true,
            textDirection: TextDirection.ltr,
            decoration: const InputDecoration(
              hintText: 'sk-xxxxxxxxxxxxxxxxx',
              prefixIcon: Icon(Icons.key_rounded),
            ),
          ),

          const SizedBox(height: 24),

          // ─── تعليمات المعالجة ───
          const Text(
            '📝 تعليمات معالجة المواد',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 4),
          Text(
            'System Prompt المستخدم عند تحويل المادة الخام إلى محاضرات',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.surfaceVariant,
              borderRadius: BorderRadius.circular(12),
            ),
            child: TextField(
              controller: TextEditingController(text: _processingPrompt),
              maxLines: 8,
              style: const TextStyle(fontSize: 13, height: 1.6),
              decoration: const InputDecoration(
                border: InputBorder.none,
                contentPadding: EdgeInsets.zero,
              ),
            ),
          ),

          const SizedBox(height: 24),

          // ─── تعليمات المحادثة ───
          const Text(
            '💬 تعليمات مساعد المحادثة',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 4),
          Text(
            'System Prompt المستخدم في مساعد AI داخل المحاضرة',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.surfaceVariant,
              borderRadius: BorderRadius.circular(12),
            ),
            child: TextField(
              controller: TextEditingController(text: _chatPrompt),
              maxLines: 8,
              style: const TextStyle(fontSize: 13, height: 1.6),
              decoration: const InputDecoration(
                border: InputBorder.none,
                contentPadding: EdgeInsets.zero,
              ),
            ),
          ),

          const SizedBox(height: 32),

          SizedBox(
            width: double.infinity,
            height: 52,
            child: ElevatedButton(
              onPressed: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: const Text('تم حفظ الإعدادات بنجاح! ✅'),
                    backgroundColor: AppColors.success,
                    behavior: SnackBarBehavior.floating,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                );
              },
              child: const Text('حفظ الإعدادات', style: TextStyle(fontSize: 16)),
            ),
          ),
          const SizedBox(height: 32),
        ],
      ),
    );
  }
}

class _ModelCard extends StatelessWidget {
  final String name;
  final String description;
  final String icon;
  final bool isSelected;
  final VoidCallback onTap;

  const _ModelCard({
    required this.name,
    required this.description,
    required this.icon,
    required this.isSelected,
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
          border: Border.all(
            color: isSelected ? AppColors.primary : AppColors.divider,
            width: isSelected ? 2 : 1,
          ),
        ),
        child: Row(
          children: [
            Text(icon, style: const TextStyle(fontSize: 24)),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
                  ),
                  Text(
                    description,
                    style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                  ),
                ],
              ),
            ),
            if (isSelected)
              const Icon(Icons.check_circle_rounded, color: AppColors.primary),
          ],
        ),
      ),
    );
  }
}
