import React from 'react';
import { UpgradeSheet } from '../UpgradeSheet';
import { GuestPhotosHero } from '../heroes/GuestPhotosHero';
import { PaywallPricePlate } from '../PaywallPricePlate';

interface Props {
  visible: boolean;
  onClose: () => void;
  onPurchase: () => void;
  onRestore?: () => void;
  price?: string;
}

export function GuestPhotosPaywallSheet({ visible, onClose, onPurchase, onRestore, price }: Props) {
  return (
    <UpgradeSheet
      visible={visible}
      onClose={onClose}
      hero={<GuestPhotosHero />}
      accent="Every moment"
      headline="Don't miss a single one"
      sub="Your guests have shared 50 so far — the first 50 are always free."
      benefits={[
        'Unlimited guest photos',
        'Video messages up to three minutes',
        'No slow-downs when the whole room uploads at once',
      ]}
      priceBlock={<PaywallPricePlate label="Lift the cap" sub="For this wedding, forever" price={price ?? '£9.99'} />}
      ctaLabel="Keep every photo"
      onPressCta={onPurchase}
      onRestore={onRestore}
      legal="One-time purchase. Photos already shared stay yours either way."
    />
  );
}
