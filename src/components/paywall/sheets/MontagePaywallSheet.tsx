import React from 'react';
import { UpgradeSheet } from '../UpgradeSheet';
import { MontageHero } from '../heroes/MontageHero';
import { PaywallPricePlate } from '../PaywallPricePlate';

interface Props {
  visible: boolean;
  onClose: () => void;
  onPurchase: () => void;
  onRestore?: () => void;
  price?: string;
}

export function MontagePaywallSheet({ visible, onClose, onPurchase, onRestore, price }: Props) {
  return (
    <UpgradeSheet
      visible={visible}
      onClose={onClose}
      hero={<MontageHero />}
      accent="Keepsake"
      headline="Turn your memories into a movie"
      benefits={[
        'Every photo, clip and voice note, curated for you',
        'Three themes, re-render as often as you like',
        'Yours to download and share, in full quality',
      ]}
      priceBlock={<PaywallPricePlate label="One-time · A single purchase, no subscription" price={price ?? '£14.99'} />}
      ctaLabel="Make our journal"
      onPressCta={onPurchase}
      onRestore={onRestore}
      legal="Charged once to your App Store account."
    />
  );
}
