import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:battechno_lms_app/main.dart' as app;

Future<void> _waitFor(Finder finder, WidgetTester tester, {int seconds = 20}) async {
  final end = DateTime.now().add(Duration(seconds: seconds));
  while (DateTime.now().isBefore(end)) {
    await tester.pump(const Duration(milliseconds: 400));
    if (finder.evaluate().isNotEmpty) return;
  }
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('student authenticated smoke against isolated API', (tester) async {
    app.main();
    await tester.pump();
    await _waitFor(find.byKey(const Key('login_email')), tester, seconds: 25);
    expect(find.byKey(const Key('login_email')), findsOneWidget);
    expect(find.byKey(const Key('login_password')), findsOneWidget);
    expect(find.byKey(const Key('login_submit')), findsOneWidget);

    // Invalid login remains on login
    await tester.enterText(find.byKey(const Key('login_email')), 'bad');
    await tester.enterText(find.byKey(const Key('login_password')), 'x');
    await tester.tap(find.byKey(const Key('login_submit')));
    await tester.pumpAndSettle(const Duration(seconds: 4));
    expect(find.byKey(const Key('login_email')), findsOneWidget);

    // Valid synthetic student
    await tester.enterText(
      find.byKey(const Key('login_email')),
      'student.a@synth-uni-a.test',
    );
    await tester.enterText(
      find.byKey(const Key('login_password')),
      'Phase8b!SyntheticPass1',
    );
    await tester.tap(find.byKey(const Key('login_submit')));
    await tester.pumpAndSettle(const Duration(seconds: 15));

    expect(
      find.byKey(const Key('login_email')),
      findsNothing,
      reason: 'expected navigation away from login after valid credentials',
    );

    // Soft probes for authenticated surfaces (locale-dependent labels).
    Future<void> tapIfPresent(Finder f) async {
      if (f.evaluate().isNotEmpty) {
        await tester.ensureVisible(f.first);
        await tester.tap(f.first, warnIfMissed: false);
        await tester.pumpAndSettle(const Duration(seconds: 4));
      }
    }

    await tapIfPresent(find.textContaining('تدريب'));
    await tapIfPresent(find.textContaining('Field'));
    await tapIfPresent(find.textContaining('إشعار'));
    await tapIfPresent(find.textContaining('Notification'));
    await tapIfPresent(find.textContaining('حضور'));
    await tapIfPresent(find.textContaining('Attendance'));
    await tapIfPresent(find.textContaining('مهام'));
    await tapIfPresent(find.textContaining('Task'));
    await tapIfPresent(find.textContaining('ملف'));
    await tapIfPresent(find.textContaining('Profile'));
    await tapIfPresent(find.textContaining('خروج'));
    await tapIfPresent(find.textContaining('Logout'));
    await tester.pumpAndSettle(const Duration(seconds: 3));
  });
}
