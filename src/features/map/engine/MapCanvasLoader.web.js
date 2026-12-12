// Pe web, Skia rulează prin CanvasKit (WebAssembly). Wasm-ul trebuie încărcat
// ÎNAINTE ca orice modul care importă '@shopify/react-native-skia' să fie
// evaluat, de aceea MapCanvas (și tot ce desenează cu Skia) e importat dinamic.
// Fișierul public/canvaskit.wasm e copiat de `npm run postinstall` (setup-skia-web).
import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

function Loading() {
  return (
    <View style={[StyleSheet.absoluteFill, styles.center]}>
      <ActivityIndicator color="#FFA0D1" />
    </View>
  );
}

export default function MapCanvasLoader(props) {
  return (
    <WithSkiaWeb
      opts={{ locateFile: (file) => `/${file}` }}
      getComponent={() => import('./MapCanvas')}
      fallback={<Loading />}
      componentProps={props}
    />
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
