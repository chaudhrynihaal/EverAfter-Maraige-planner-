import React, { useState } from 'react';
import { View } from 'react-native';
import { UpgradeSheet } from '../UpgradeSheet';
import { GuestCapacityHero } from '../heroes/GuestCapacityHero';
import { PaywallPriceCard } from '../PaywallPriceCard';

interface Props {
  visible: boolean;
  onClose: () => void;
  onPurchase: (tier: 'free' | 'unlimited') => void;
  onRestore?: () => void;
  unlimitedPrice?: string;
}

export function GuestCapacityPaywallSheet({ visible, onClose, onPurchase, onRestore, unlimitedPrice }: Props) {
  const [tier, setTier] = useState<'free' | 'unlimited'>('unlimited');

  return (
    <UpgradeSheet
      visible={visible}
      onClose={onClose}
      hero={<GuestCapacityHero />}
      accent="Everyone"
      headline="Built for weddings of any size"
      benefits={[
        'Guest list without a ceiling',
        'As many tables and seating plans as the room needs',
        'Import the rest of your contacts in one go',
      ]}
      priceBlock={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <PaywallPriceCard
            eyebrow="Free"
            price="Up to 75"
            priceSize={20}
            suffix="guests · 9 tables"
            stackSuffix
            selected={tier === 'free'}
            onPress={() => setTier('free')}
          />
          <PaywallPriceCard
            eyebrow="Unlimited"
            price={unlimitedPrice ?? '£7.99'}
            priceSize={24}
            suffix="once, for this wedding"
            stackSuffix
            selected={tier === 'unlimited'}
            onPress={() => setTier('unlimited')}
          />
        </View>
      }
      ctaLabel="Invite everyone"
      onPressCta={() => onPurchase(tier)}
      onRestore={onRestore}
      legal="One-time purchase. Your first 75 guests are never affected."
    />
  );
}
