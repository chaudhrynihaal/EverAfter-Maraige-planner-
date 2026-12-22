import React, { useState } from 'react';
import { View } from 'react-native';
import { UpgradeSheet } from '../UpgradeSheet';
import { AskVeraHero } from '../heroes/AskVeraHero';
import { PaywallPriceCard } from '../PaywallPriceCard';

interface Props {
  visible: boolean;
  onClose: () => void;
  onPurchase: (planId: 'monthly' | 'annual') => void;
  onRestore?: () => void;
  // Live RevenueCat prices, once the products exist — falls back to the
  // designed copy so the sheet still looks right before that's wired up.
  monthlyPrice?: string;
  annualPrice?: string;
}

export function AskVeraPaywallSheet({ visible, onClose, onPurchase, onRestore, monthlyPrice, annualPrice }: Props) {
  const [plan, setPlan] = useState<'monthly' | 'annual'>('annual');

  return (
    <UpgradeSheet
      visible={visible}
      onClose={onClose}
      hero={<AskVeraHero />}
      accent="Always on"
      headline="Your AI wedding planner"
      benefits={[
        'Ask Vera as often as you like',
        'The Disagreement Mediator, for the tricky ones',
        'Answers first in line',
      ]}
      priceBlock={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <PaywallPriceCard
            eyebrow="Monthly"
            price={monthlyPrice ?? '£4.99'}
            suffix="/ mo"
            selected={plan === 'monthly'}
            onPress={() => setPlan('monthly')}
          />
          <PaywallPriceCard
            eyebrow="Annual"
            price={annualPrice ?? '£39.99'}
            suffix="/ yr"
            badge="Save 33%"
            selected={plan === 'annual'}
            onPress={() => setPlan('annual')}
          />
        </View>
      }
      ctaLabel="Start with Vera"
      onPressCta={() => onPurchase(plan)}
      onRestore={onRestore}
      legal="Renews automatically until cancelled. Cancel any time in Settings."
    />
  );
}
