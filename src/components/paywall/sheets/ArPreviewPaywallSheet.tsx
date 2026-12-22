import React from 'react';
import { UpgradeSheet } from '../UpgradeSheet';
import { ArPreviewHero } from '../heroes/ArPreviewHero';
import { PaywallPricePlate } from '../PaywallPricePlate';

interface Props {
  visible: boolean;
  onClose: () => void;
  onPurchase: () => void;
  onRestore?: () => void;
  price?: string;
}

export function ArPreviewPaywallSheet({ visible, onClose, onPurchase, onRestore, price }: Props) {
  return (
    <UpgradeSheet
      visible={visible}
      onClose={onClose}
      hero={<ArPreviewHero />}
      accent="Imagine it"
      headline="See your reception before it's real"
      benefits={[
        'Place tables, the bar and the dance floor in the empty room',
        "Uses your seating plan, so it's the real layout",
        'Save mock-ups to share with your venue',
      ]}
      priceBlock={<PaywallPricePlate label="One-time · Unlocks for every venue visit" price={price ?? '£4.99'} />}
      ctaLabel="Unlock venue preview"
      onPressCta={onPurchase}
      onRestore={onRestore}
      legal="Charged once. Needs a camera; not true AR tracking."
    />
  );
}
