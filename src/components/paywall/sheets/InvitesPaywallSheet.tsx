import React from 'react';
import { UpgradeSheet } from '../UpgradeSheet';
import { InvitesHero } from '../heroes/InvitesHero';
import { PaywallPricePlate } from '../PaywallPricePlate';

interface Props {
  visible: boolean;
  onClose: () => void;
  onPurchase: () => void;
  onRestore?: () => void;
  price?: string;
}

export function InvitesPaywallSheet({ visible, onClose, onPurchase, onRestore, price }: Props) {
  return (
    <UpgradeSheet
      visible={visible}
      onClose={onClose}
      hero={<InvitesHero />}
      accent="Every template"
      headline="Every download, watermark-free"
      benefits={[
        'All five designs — Classic, Modern, Rustic, Vintage, Geometric',
        'Downloads with no watermark, print-ready',
        'Personalised for every guest, sent straight from the app',
      ]}
      priceBlock={<PaywallPricePlate label="Template pack · One-time, for this wedding" price={price ?? '£6.99'} />}
      ctaLabel="Unlock all templates"
      onPressCta={onPurchase}
      onRestore={onRestore}
      legal="Classic Elegance stays free with a small watermark."
    />
  );
}
