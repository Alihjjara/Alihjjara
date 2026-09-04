import 'package:flutter_bloc/flutter_bloc.dart';

// ─── الحالات ───
abstract class PaymentState {}
class PaymentInitial extends PaymentState {}
class PaymentVerifying extends PaymentState {}
class PaymentSuccess extends PaymentState {
  final String subjectId;
  PaymentSuccess(this.subjectId);
}
class PaymentError extends PaymentState {
  final String message;
  PaymentError(this.message);
}

// ─── Cubit ───
class PaymentCubit extends Cubit<PaymentState> {
  PaymentCubit() : super(PaymentInitial());

  Future<void> activateCode(String code, String subjectId) async {
    emit(PaymentVerifying());
    await Future.delayed(const Duration(seconds: 1));

    if (code.startsWith('ALM-') && code.length == 13) {
      emit(PaymentSuccess(subjectId));
    } else {
      emit(PaymentError('الكود غير صالح'));
    }
  }
}
