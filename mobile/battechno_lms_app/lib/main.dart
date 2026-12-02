import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';

import 'app/app.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  // Avoid blocking the first frame / splash on network font downloads
  // (common hang on emulators and restricted networks).
  // Integration tests may enable runtime fetching via --dart-define=INTEGRATION_TEST=true
  // when fonts are not bundled as assets.
  const integrationTest = bool.fromEnvironment('INTEGRATION_TEST');
  GoogleFonts.config.allowRuntimeFetching = integrationTest;
  runApp(const ProviderScope(child: BattechnoLmsApp()));
}
