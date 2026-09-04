import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../core/theme/app_colors.dart';
import '../../lecture/domain/models/lecture_model.dart';
import '../widgets/audio_player/lecture_audio_player.dart';
import '../widgets/calculator/scientific_calculator.dart';
import '../widgets/drawing_canvas/drawing_overlay.dart';
import '../widgets/ai_chat/ai_chat_overlay.dart';
import '../widgets/ai_chat/ai_chat_cubit.dart';

/// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
/// 📖 شاشة المحاضرة - القلب النابض للتطبيق
/// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
class LectureScreen extends StatefulWidget {
  final String lectureId;

  const LectureScreen({super.key, required this.lectureId});

  @override
  State<LectureScreen> createState() => _LectureScreenState();
}

class _LectureScreenState extends State<LectureScreen> {
  bool _isAudioPlaying = false;
  double _audioSpeed = 1.0;
  bool _isBookmarked = false;

  // محتوى المحاضرة (سيأتي من قاعدة البيانات)
  final LectureModel _lecture = const LectureModel(
    id: 'lec_1',
    title: 'المحاضرة الأولى: مقدمة في التحليل الرياضي',
    order: 1,
    subjectId: 'subj_1',
    content: '''
# مقدمة في التحليل الرياضي

## 1. النهايات (Limits)

النهاية هي مفهوم أساسي في التحليل الرياضي. تُعرّف نهاية الدالة f(x) عندما تقترب x من القيمة a بأنها القيمة L التي تقترب منها f(x).

### التعريف الرسمي:
نقول أن نهاية f(x) عندما x → a تساوي L إذا كان لكل ε > 0 يوجد δ > 0 بحيث:

|f(x) - L| < ε عندما 0 < |x - a| < δ

### مثال 1:
احسب النهاية: lim(x→2) (x² - 4)/(x - 2)

**الحل:**
(x² - 4)/(x - 2) = (x + 2)(x - 2)/(x - 2) = x + 2

إذن: lim(x→2) (x² - 4)/(x - 2) = 2 + 2 = 4

## 2. الاشتقاق (Differentiation)

الاشتقاق هو عملية حساب معدل تغير الدالة بالنسبة للمتغير المستقل.

### تعريف المشتقة:
f'(x) = lim(h→0) [f(x + h) - f(x)] / h

### قواعد الاشتقاق الأساسية:

1. **قاعدة القوة:** إذا كانت f(x) = xⁿ فإن f'(x) = nxⁿ⁻¹

2. **قاعدة المجموع:** (f + g)' = f' + g'

3. **قاعدة الضرب:** (f·g)' = f'·g + f·g'

4. **قاعدة السلسلة:** إذا كانت y = f(g(x)) فإن y' = f'(g(x))·g'(x)

### مثال 2:
أوجد مشتقة: f(x) = 3x⁴ + 2x² - 5x + 7

**الحل:**
f'(x) = 12x³ + 4x - 5

### مثال 3:
أوجد مشتقة: f(x) = sin(x²)

**الحل (باستخدام قاعدة السلسلة):**
f'(x) = cos(x²) · 2x = 2x·cos(x²)

## 3. التكامل (Integration)

التكامل هو العملية العكسية للاشتقاق.

### التكامل غير المحدد:
∫f(x)dx = F(x) + C

حيث F'(x) = f(x) و C ثابت التكامل.

### صيغ التكامل الأساسية:
- ∫xⁿ dx = xⁿ⁺¹/(n+1) + C (عندما n ≠ -1)
- ∫1/x dx = ln|x| + C
- ∫eˣ dx = eˣ + C
- ∫sin(x) dx = -cos(x) + C
- ∫cos(x) dx = sin(x) + C
''',
    summary: 'تتناول هذه المحاضرة مقدمة في التحليل الرياضي تشمل النهايات والاشتقاق والتكامل مع أمثلة تطبيقية.',
    keyPoints: [
      'تعريف النهاية والتعريف الرسمي (ε-δ)',
      'قواعد الاشتقاق: القوة، المجموع، الضرب، السلسلة',
      'التكامل كعملية عكسية للاشتقاق',
      'صيغ التكامل الأساسية',
    ],
  );

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(
          _lecture.title,
          style: const TextStyle(fontSize: 16),
          overflow: TextOverflow.ellipsis,
        ),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () => Navigator.pop(context),
        ),
        actions: [
          IconButton(
            icon: Icon(
              _isBookmarked ? Icons.bookmark_rounded : Icons.bookmark_border_rounded,
              color: _isBookmarked ? AppColors.accent : null,
            ),
            onPressed: () => setState(() => _isBookmarked = !_isBookmarked),
          ),
          PopupMenuButton(
            icon: const Icon(Icons.more_vert_rounded),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            itemBuilder: (context) => [
              const PopupMenuItem(
                value: 'summary',
                child: Row(children: [
                  Icon(Icons.summarize_rounded, size: 20),
                  SizedBox(width: 12),
                  Text('ملخص المحاضرة'),
                ]),
              ),
              const PopupMenuItem(
                value: 'font',
                child: Row(children: [
                  Icon(Icons.text_fields_rounded, size: 20),
                  SizedBox(width: 12),
                  Text('حجم الخط'),
                ]),
              ),
              const PopupMenuItem(
                value: 'theme',
                child: Row(children: [
                  Icon(Icons.dark_mode_rounded, size: 20),
                  SizedBox(width: 12),
                  Text('الوضع الليلي'),
                ]),
              ),
            ],
          ),
        ],
      ),
      body: Stack(
        children: [
          // ─── محتوى المحاضرة ───
          ListView(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 120),
            children: [
              // ─── ملخص ───
              if (_lecture.summary != null) ...[
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: AppColors.info.withOpacity(0.08),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AppColors.info.withOpacity(0.2)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(Icons.info_outline_rounded, size: 18, color: AppColors.info),
                          SizedBox(width: 8),
                          Text(
                            'ملخص',
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                              color: AppColors.info,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _lecture.summary!,
                        style: TextStyle(
                          fontSize: 13,
                          color: AppColors.textSecondary,
                          height: 1.6,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],

              // ─── النقاط المهمة ───
              if (_lecture.keyPoints.isNotEmpty) ...[
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: AppColors.accent.withOpacity(0.08),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AppColors.accent.withOpacity(0.2)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(Icons.star_outline_rounded, size: 18, color: AppColors.accent),
                          SizedBox(width: 8),
                          Text(
                            'النقاط المهمة',
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                              color: AppColors.accent,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      ..._lecture.keyPoints.map((point) => Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  width: 6,
                                  height: 6,
                                  margin: const EdgeInsets.only(top: 7, left: 8),
                                  decoration: const BoxDecoration(
                                    color: AppColors.accent,
                                    shape: BoxShape.circle,
                                  ),
                                ),
                                Expanded(
                                  child: Text(
                                    point,
                                    style: TextStyle(
                                      fontSize: 13,
                                      color: AppColors.textPrimary,
                                      height: 1.5,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          )),
                    ],
                  ),
                ),
                const SizedBox(height: 20),
              ],

              // ─── المحتوى ───
              _buildContent(),
            ],
          ),

          // ─── شريط الأدوات السفلي ───
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: _buildBottomToolbar(context),
          ),
        ],
      ),
    );
  }

  Widget _buildContent() {
    // تقسيم المحتوى وعرضه
    final lines = _lecture.content.split('\n');
    final widgets = <Widget>[];

    for (final line in lines) {
      if (line.startsWith('# ')) {
        widgets.add(Padding(
          padding: const EdgeInsets.only(top: 20, bottom: 12),
          child: Text(
            line.substring(2),
            style: const TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.bold,
              color: AppColors.primary,
            ),
          ),
        ));
      } else if (line.startsWith('## ')) {
        widgets.add(Padding(
          padding: const EdgeInsets.only(top: 16, bottom: 8),
          child: Text(
            line.substring(3),
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w600,
            ),
          ),
        ));
      } else if (line.startsWith('### ')) {
        widgets.add(Padding(
          padding: const EdgeInsets.only(top: 12, bottom: 6),
          child: Text(
            line.substring(4),
            style: const TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w600,
            ),
          ),
        ));
      } else if (line.startsWith('**') && line.endsWith('**')) {
        widgets.add(Padding(
          padding: const EdgeInsets.only(bottom: 4),
          child: Text(
            line.replaceAll('**', ''),
            style: const TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.bold,
            ),
          ),
        ));
      } else if (line.startsWith('- ') || line.startsWith('• ')) {
        widgets.add(Padding(
          padding: const EdgeInsets.only(bottom: 4, right: 12),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('•  ', style: TextStyle(fontSize: 15, color: AppColors.primary)),
              Expanded(
                child: Text(
                  line.substring(2),
                  style: const TextStyle(fontSize: 15, height: 1.7),
                ),
              ),
            ],
          ),
        ));
      } else if (line.trim().isNotEmpty) {
        // التحقق إذا كان سطر معادلة
        if (line.contains('∫') || line.contains('lim') || line.contains("f'") || line.contains('∑')) {
          widgets.add(Container(
            margin: const EdgeInsets.symmetric(vertical: 8),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.surfaceVariant,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.primary.withOpacity(0.15)),
            ),
            child: Text(
              line,
              style: const TextStyle(
                fontSize: 15,
                fontFamily: 'monospace',
                color: AppColors.primaryDark,
                height: 1.5,
              ),
              textAlign: TextAlign.center,
              direction: TextDirection.ltr,
            ),
          ));
        } else {
          widgets.add(Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Text(
              line,
              style: const TextStyle(
                fontSize: 15,
                height: 1.7,
              ),
            ),
          ));
        }
      } else {
        widgets.add(const SizedBox(height: 8));
      }
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: widgets,
    );
  }

  Widget _buildBottomToolbar(BuildContext context) {
    return Container(
      padding: EdgeInsets.only(
        left: 16,
        right: 16,
        top: 12,
        bottom: MediaQuery.of(context).padding.bottom + 12,
      ),
      decoration: BoxDecoration(
        color: Colors.white,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.08),
            blurRadius: 20,
            offset: const Offset(0, -4),
          ),
        ],
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        children: [
          // 🔊 قراءة صوتية
          _ToolbarButton(
            icon: _isAudioPlaying ? Icons.pause_rounded : Icons.volume_up_rounded,
            label: 'صوت',
            isActive: _isAudioPlaying,
            onTap: () => setState(() => _isAudioPlaying = !_isAudioPlaying),
          ),

          // 🤖 مساعد AI
          _ToolbarButton(
            icon: Icons.smart_toy_rounded,
            label: 'مساعد AI',
            onTap: () => _showAIChat(context),
          ),

          // ✏️ رسم بالقلم
          _ToolbarButton(
            icon: Icons.edit_rounded,
            label: 'قلم',
            onTap: () => _showDrawingCanvas(context),
          ),

          // 🧮 حاسبة
          _ToolbarButton(
            icon: Icons.calculate_rounded,
            label: 'حاسبة',
            onTap: () => _showCalculator(context),
          ),

          // 📝 ملخص
          _ToolbarButton(
            icon: Icons.summarize_rounded,
            label: 'ملخص',
            onTap: () => _showSummary(context),
          ),
        ],
      ),
    );
  }

  void _showAIChat(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => const AIChatOverlay(),
    );
  }

  void _showDrawingCanvas(BuildContext context) {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => const DrawingOverlay()),
    );
  }

  void _showCalculator(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => const ScientificCalculator(),
    );
  }

  void _showSummary(BuildContext context) {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (context) => Container(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              children: [
                Icon(Icons.summarize_rounded, color: AppColors.accent),
                SizedBox(width: 8),
                Text(
                  'ملخص المحاضرة',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Text(
              _lecture.summary ?? 'لا يوجد ملخص متاح',
              style: const TextStyle(fontSize: 14, height: 1.7),
            ),
            const SizedBox(height: 16),
            const Text(
              'النقاط الرئيسية:',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 8),
            ..._lecture.keyPoints.map((p) => Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Text('• $p', style: const TextStyle(fontSize: 14)),
                )),
          ],
        ),
      ),
    );
  }
}

class _ToolbarButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool isActive;

  const _ToolbarButton({
    required this.icon,
    required this.label,
    required this.onTap,
    this.isActive = false,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: isActive ? AppColors.primary.withOpacity(0.1) : Colors.transparent,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              color: isActive ? AppColors.primary : AppColors.textSecondary,
              size: 22,
            ),
            const SizedBox(height: 2),
            Text(
              label,
              style: TextStyle(
                fontSize: 10,
                color: isActive ? AppColors.primary : AppColors.textSecondary,
                fontWeight: isActive ? FontWeight.w600 : FontWeight.w400,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
