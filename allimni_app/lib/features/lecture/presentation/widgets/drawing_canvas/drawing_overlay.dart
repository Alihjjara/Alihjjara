import 'package:flutter/material.dart';
import '../../../core/theme/app_colors.dart';

/// ✏️ لوحة الرسم بالقلم
class DrawingOverlay extends StatefulWidget {
  const DrawingOverlay({super.key});

  @override
  State<DrawingOverlay> createState() => _DrawingOverlayState();
}

class _DrawingOverlayState extends State<DrawingOverlay> {
  final List<DrawingPoint> _points = [];
  Color _selectedColor = Colors.black;
  double _strokeWidth = 3.0;
  bool _isEraser = false;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('ارسم سؤالك'),
        leading: IconButton(
          icon: const Icon(Icons.close_rounded),
          onPressed: () => Navigator.pop(context),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.undo_rounded),
            onPressed: () {
              setState(() {
                if (_points.isNotEmpty) _points.removeLast();
              });
            },
          ),
          IconButton(
            icon: const Icon(Icons.delete_rounded),
            onPressed: () => setState(() => _points.clear()),
          ),
          TextButton(
            onPressed: () {
              // إرسال الرسم للـ AI
              Navigator.pop(context);
            },
            child: const Text('إرسال', style: TextStyle(fontWeight: FontWeight.w600)),
          ),
        ],
      ),
      body: Column(
        children: [
          // ─── شريط الأدوات ───
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            color: AppColors.surfaceVariant,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: [
                // ألوان
                ...[Colors.black, Colors.blue, Colors.red, Colors.green].map((color) {
                  return InkWell(
                    onTap: () {
                      setState(() {
                        _selectedColor = color;
                        _isEraser = false;
                      });
                    },
                    child: Container(
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(
                        color: color,
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: _selectedColor == color && !_isEraser
                              ? AppColors.primary
                              : Colors.transparent,
                          width: 3,
                        ),
                      ),
                    ),
                  );
                }),
                // ممحاة
                InkWell(
                  onTap: () => setState(() => _isEraser = true),
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      border: Border.all(
                        color: _isEraser ? AppColors.primary : Colors.transparent,
                        width: 2,
                      ),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: const Icon(Icons.auto_fix_high_rounded, size: 22),
                  ),
                ),
                // حجم القلم
                Row(
                  children: [
                    const Icon(Icons.edit, size: 16),
                    Slider(
                      value: _strokeWidth,
                      min: 1,
                      max: 10,
                      divisions: 9,
                      onChanged: (v) => setState(() => _strokeWidth = v),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // ─── لوحة الرسم ───
          Expanded(
            child: GestureDetector(
              onPanStart: (details) {
                setState(() {
                  _points.add(DrawingPoint(
                    offset: details.localPosition,
                    color: _isEraser ? Colors.white : _selectedColor,
                    strokeWidth: _isEraser ? 20 : _strokeWidth,
                    isNewStroke: true,
                  ));
                });
              },
              onPanUpdate: (details) {
                setState(() {
                  _points.add(DrawingPoint(
                    offset: details.localPosition,
                    color: _isEraser ? Colors.white : _selectedColor,
                    strokeWidth: _isEraser ? 20 : _strokeWidth,
                    isNewStroke: false,
                  ));
                });
              },
              child: CustomPaint(
                painter: DrawingPainter(points: _points),
                size: Size.infinite,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class DrawingPoint {
  final Offset offset;
  final Color color;
  final double strokeWidth;
  final bool isNewStroke;

  DrawingPoint({
    required this.offset,
    required this.color,
    required this.strokeWidth,
    this.isNewStroke = false,
  });
}

class DrawingPainter extends CustomPainter {
  final List<DrawingPoint> points;

  DrawingPainter({required this.points});

  @override
  void paint(Canvas canvas, Size size) {
    for (int i = 0; i < points.length - 1; i++) {
      if (points[i + 1].isNewStroke) continue;

      final paint = Paint()
        ..color = points[i].color
        ..strokeCap = StrokeCap.round
        ..strokeWidth = points[i].strokeWidth
        ..style = PaintingStyle.stroke;

      canvas.drawLine(points[i].offset, points[i + 1].offset, paint);
    }
  }

  @override
  bool shouldRepaint(DrawingPainter oldDelegate) => true;
}
