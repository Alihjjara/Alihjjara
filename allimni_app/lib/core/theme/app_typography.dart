import 'package:flutter/material.dart';
import 'app_colors.dart';

/// نظام الخطوط - Cairo للعربي، Inter للإنجليزي
class AppTypography {
  AppTypography._();

  // ─── أحجام الخطوط ───
  static const double _displayLarge = 32;
  static const double _displayMedium = 28;
  static const double _displaySmall = 24;
  static const double _headlineLarge = 22;
  static const double _headlineMedium = 20;
  static const double _headlineSmall = 18;
  static const double _titleLarge = 17;
  static const double _titleMedium = 16;
  static const double _titleSmall = 14;
  static const double _bodyLarge = 16;
  static const double _bodyMedium = 14;
  static const double _bodySmall = 12;
  static const double _labelLarge = 14;
  static const double _labelMedium = 12;
  static const double _labelSmall = 10;

  // ─── أوزان الخطوط ───
  static const FontWeight _light = FontWeight.w300;
  static const FontWeight _regular = FontWeight.w400;
  static const FontWeight _medium = FontWeight.w500;
  static const FontWeight _semiBold = FontWeight.w600;
  static const FontWeight _bold = FontWeight.w700;

  // ─── اسم الخط ───
  static const String _arabicFontFamily = 'Cairo';
  static const String _englishFontFamily = 'Inter';

  static TextTheme lightTextTheme = TextTheme(
    displayLarge: TextStyle(
      fontSize: _displayLarge,
      fontWeight: _bold,
      color: AppColors.textPrimary,
      fontFamily: _arabicFontFamily,
      height: 1.3,
    ),
    displayMedium: TextStyle(
      fontSize: _displayMedium,
      fontWeight: _bold,
      color: AppColors.textPrimary,
      fontFamily: _arabicFontFamily,
      height: 1.3,
    ),
    displaySmall: TextStyle(
      fontSize: _displaySmall,
      fontWeight: _bold,
      color: AppColors.textPrimary,
      fontFamily: _arabicFontFamily,
      height: 1.3,
    ),
    headlineLarge: TextStyle(
      fontSize: _headlineLarge,
      fontWeight: _semiBold,
      color: AppColors.textPrimary,
      fontFamily: _arabicFontFamily,
      height: 1.4,
    ),
    headlineMedium: TextStyle(
      fontSize: _headlineMedium,
      fontWeight: _semiBold,
      color: AppColors.textPrimary,
      fontFamily: _arabicFontFamily,
      height: 1.4,
    ),
    headlineSmall: TextStyle(
      fontSize: _headlineSmall,
      fontWeight: _semiBold,
      color: AppColors.textPrimary,
      fontFamily: _arabicFontFamily,
      height: 1.4,
    ),
    titleLarge: TextStyle(
      fontSize: _titleLarge,
      fontWeight: _medium,
      color: AppColors.textPrimary,
      fontFamily: _arabicFontFamily,
      height: 1.4,
    ),
    titleMedium: TextStyle(
      fontSize: _titleMedium,
      fontWeight: _medium,
      color: AppColors.textPrimary,
      fontFamily: _arabicFontFamily,
      height: 1.5,
    ),
    titleSmall: TextStyle(
      fontSize: _titleSmall,
      fontWeight: _medium,
      color: AppColors.textSecondary,
      fontFamily: _arabicFontFamily,
      height: 1.5,
    ),
    bodyLarge: TextStyle(
      fontSize: _bodyLarge,
      fontWeight: _regular,
      color: AppColors.textPrimary,
      fontFamily: _arabicFontFamily,
      height: 1.6,
    ),
    bodyMedium: TextStyle(
      fontSize: _bodyMedium,
      fontWeight: _regular,
      color: AppColors.textPrimary,
      fontFamily: _arabicFontFamily,
      height: 1.6,
    ),
    bodySmall: TextStyle(
      fontSize: _bodySmall,
      fontWeight: _regular,
      color: AppColors.textSecondary,
      fontFamily: _arabicFontFamily,
      height: 1.5,
    ),
    labelLarge: TextStyle(
      fontSize: _labelLarge,
      fontWeight: _medium,
      color: AppColors.textOnPrimary,
      fontFamily: _arabicFontFamily,
      letterSpacing: 0.5,
    ),
    labelMedium: TextStyle(
      fontSize: _labelMedium,
      fontWeight: _medium,
      color: AppColors.textSecondary,
      fontFamily: _arabicFontFamily,
    ),
    labelSmall: TextStyle(
      fontSize: _labelSmall,
      fontWeight: _medium,
      color: AppColors.textHint,
      fontFamily: _arabicFontFamily,
    ),
  );

  static TextTheme darkTextTheme = lightTextTheme.copyWith(
    displayLarge: lightTextTheme.displayLarge!.copyWith(color: AppColors.darkTextPrimary),
    displayMedium: lightTextTheme.displayMedium!.copyWith(color: AppColors.darkTextPrimary),
    displaySmall: lightTextTheme.displaySmall!.copyWith(color: AppColors.darkTextPrimary),
    headlineLarge: lightTextTheme.headlineLarge!.copyWith(color: AppColors.darkTextPrimary),
    headlineMedium: lightTextTheme.headlineMedium!.copyWith(color: AppColors.darkTextPrimary),
    headlineSmall: lightTextTheme.headlineSmall!.copyWith(color: AppColors.darkTextPrimary),
    titleLarge: lightTextTheme.titleLarge!.copyWith(color: AppColors.darkTextPrimary),
    titleMedium: lightTextTheme.titleMedium!.copyWith(color: AppColors.darkTextPrimary),
    titleSmall: lightTextTheme.titleSmall!.copyWith(color: AppColors.darkTextSecondary),
    bodyLarge: lightTextTheme.bodyLarge!.copyWith(color: AppColors.darkTextPrimary),
    bodyMedium: lightTextTheme.bodyMedium!.copyWith(color: AppColors.darkTextPrimary),
    bodySmall: lightTextTheme.bodySmall!.copyWith(color: AppColors.darkTextSecondary),
  );
}
