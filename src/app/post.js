import Placeholder from '../components/Placeholder';

// Opened by the "+" button as a modal.
export default function PostScreen() {
  return (
    <Placeholder
      modal
      title="Live / Preview"
      owner="neatribuit"
      items={[
        'Filmezi un preview scurt (max 15s) sau pornești un live',
        'Zona se detectează automat din locație',
        'Preview-urile expiră după 30 min, ca feed-ul să arate doar ce e acum',
      ]}
    />
  );
}
