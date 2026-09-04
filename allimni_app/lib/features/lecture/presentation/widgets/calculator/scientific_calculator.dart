import 'package:flutter/material.dart';
import '../../../core/theme/app_colors.dart';

/// 🧮 الآلة الحاسبة العلمية
class ScientificCalculator extends StatefulWidget {
  const ScientificCalculator({super.key});

  @override
  State<ScientificCalculator> createState() => _ScientificCalculatorState();
}

class _ScientificCalculatorState extends State<ScientificCalculator> {
  String _display = '0';
  String _expression = '';
  bool _isNewExpression = true;

  void _onPressed(String value) {
    setState(() {
      if (value == 'C') {
        _display = '0';
        _expression = '';
        _isNewExpression = true;
      } else if (value == '⌫') {
        if (_display.length > 1) {
          _display = _display.substring(0, _display.length - 1);
        } else {
          _display = '0';
          _isNewExpression = true;
        }
      } else if (value == '=') {
        _calculate();
      } else {
        if (_isNewExpression) {
          _display = value;
          _isNewExpression = false;
        } else {
          _display += value;
        }
        _expression += value;
      }
    });
  }

  void _calculate() {
    try {
      String expr = _expression
          .replaceAll('×', '*')
          .replaceAll('÷', '/')
          .replaceAll('π', '3.14159265359')
          .replaceAll('e', '2.71828182846');

      // تقييم بسيط للتعبير
      double result = _evaluateExpression(expr);
      setState(() {
        _display = result.toStringAsFixed(
          result == result.roundToDouble() ? 0 : 6,
        );
        _expression = _display;
        _isNewExpression = true;
      });
    } catch (e) {
      setState(() {
        _display = 'خطأ';
        _isNewExpression = true;
      });
    }
  }

  double _evaluateExpression(String expr) {
    // مبسط - في الإنتاج سيستخدم مكتبة math_expressions
    try {
      // محاولة بسيطة للتقييم
      if (expr.contains('+')) {
        final parts = expr.split('+');
        return parts.fold(0.0, (sum, p) => sum + double.parse(p.trim()));
      }
      if (expr.contains('-')) {
        final parts = expr.split('-');
        return double.parse(parts[0].trim()) -
            parts.skip(1).fold(0.0, (sum, p) => sum + double.parse(p.trim()));
      }
      return double.parse(expr);
    } catch (_) {
      return 0;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      height: MediaQuery.of(context).size.height * 0.65,
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: Column(
        children: [
          // ─── Header ───
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 16, 24, 8),
            child: Row(
              children: [
                const Icon(Icons.calculate_rounded, color: AppColors.primary),
                const SizedBox(width: 8),
                const Text(
                  'الآلة الحاسبة العلمية',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const Spacer(),
                IconButton(
                  icon: const Icon(Icons.close_rounded),
                  onPressed: () => Navigator.pop(context),
                ),
              ],
            ),
          ),

          // ─── الشاشة ───
          Container(
            margin: const EdgeInsets.symmetric(horizontal: 16),
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: AppColors.darkBackground,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  _expression.isEmpty ? '' : _expression,
                  style: TextStyle(
                    color: Colors.white.withOpacity(0.5),
                    fontSize: 16,
                  ),
                ),
                Text(
                  _display,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 36,
                    fontWeight: FontWeight.w300,
                  ),
                  textAlign: TextAlign.left,
                  textDirection: TextDirection.ltr,
                ),
              ],
            ),
          ),

          const SizedBox(height: 16),

          // ─── الأزرار العلمية ───
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                _SciButton(label: 'sin', onTap: () => _onPressed('sin(')),
                _SciButton(label: 'cos', onTap: () => _onPressed('cos(')),
                _SciButton(label: 'tan', onTap: () => _onPressed('tan(')),
                _SciButton(label: 'log', onTap: () => _onPressed('log(')),
                _SciButton(label: 'ln', onTap: () => _onPressed('ln(')),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                _SciButton(label: '√', onTap: () => _onPressed('√(')),
                _SciButton(label: 'x²', onTap: () => _onPressed('^2')),
                _SciButton(label: 'π', onTap: () => _onPressed('π')),
                _SciButton(label: 'e', onTap: () => _onPressed('e')),
                _SciButton(label: '(', onTap: () => _onPressed('(')),
                _SciButton(label: ')', onTap: () => _onPressed(')')),
              ],
            ),
          ),
          const SizedBox(height: 12),

          // ─── الأزرار الرقمية ───
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Column(
                children: [
                  Row(children: [
                    _NumButton(label: '7', onTap: () => _onPressed('7')),
                    _NumButton(label: '8', onTap: () => _onPressed('8')),
                    _NumButton(label: '9', onTap: () => _onPressed('9')),
                    _OpButton(label: '÷', onTap: () => _onPressed('÷')),
                    _OpButton(label: 'C', onTap: () => _onPressed('C'), isClear: true),
                  ]),
                  Row(children: [
                    _NumButton(label: '4', onTap: () => _onPressed('4')),
                    _NumButton(label: '5', onTap: () => _onPressed('5')),
                    _NumButton(label: '6', onTap: () => _onPressed('6')),
                    _OpButton(label: '×', onTap: () => _onPressed('×')),
                    _OpButton(label: '⌫', onTap: () => _onPressed('⌫')),
                  ]),
                  Row(children: [
                    _NumButton(label: '1', onTap: () => _onPressed('1')),
                    _NumButton(label: '2', onTap: () => _onPressed('2')),
                    _NumButton(label: '3', onTap: () => _onPressed('3')),
                    _OpButton(label: '-', onTap: () => _onPressed('-')),
                    _EqualButton(onTap: () => _onPressed('=')),
                  ]),
                  Row(children: [
                    _NumButton(label: '0', onTap: () => _onPressed('0')),
                    _NumButton(label: '.', onTap: () => _onPressed('.')),
                    _NumButton(label: '%', onTap: () => _onPressed('%')),
                    _OpButton(label: '+', onTap: () => _onPressed('+')),
                    const SizedBox(width: 60),
                  ]),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SciButton extends StatelessWidget {
  final String label;
  final VoidCallback onTap;

  const _SciButton({required this.label, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Padding(
        padding: const EdgeInsets.all(2),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(8),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 10),
            decoration: BoxDecoration(
              color: AppColors.primary.withOpacity(0.1),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Center(
              child: Text(
                label,
                style: const TextStyle(
                  color: AppColors.primary,
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _NumButton extends StatelessWidget {
  final String label;
  final VoidCallback onTap;

  const _NumButton({required this.label, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Padding(
        padding: const EdgeInsets.all(3),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(12),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 14),
            decoration: BoxDecoration(
              color: AppColors.surfaceVariant,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Center(
              child: Text(
                label,
                style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w500),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _OpButton extends StatelessWidget {
  final String label;
  final VoidCallback onTap;
  final bool isClear;

  const _OpButton({required this.label, required this.onTap, this.isClear = false});

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Padding(
        padding: const EdgeInsets.all(3),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(12),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 14),
            decoration: BoxDecoration(
              color: isClear ? AppColors.error.withOpacity(0.1) : AppColors.accent.withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Center(
              child: Text(
                label,
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w600,
                  color: isClear ? AppColors.error : AppColors.accent,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _EqualButton extends StatelessWidget {
  final VoidCallback onTap;

  const _EqualButton({required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Padding(
        padding: const EdgeInsets.all(3),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(12),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 14),
            decoration: BoxDecoration(
              gradient: AppColors.primaryGradient,
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Center(
              child: Text(
                '=',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
