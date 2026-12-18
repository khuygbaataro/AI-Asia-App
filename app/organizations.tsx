// Тусламжийн байгууллагын жагсаалт (туршилтын). Яаралтай товч header-д үргэлж харагдана.
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, TextInput, View } from 'react-native';

import { Btn, Card, Chip, H2, HotlineCard, P, Row, Screen } from '../src/components/ui';
import { organizations, ui } from '../src/content';
import type { Organization } from '../src/content';
import { filterOrganizations, orgTypes, telHref } from '../src/screens/organizations';
import { colors, font, fonts, radius, space } from '../src/theme';

const t = ui.organizations;

function typeLabel(type: string): string {
  const map: Record<string, string> = t.types;
  return map[type] ?? type;
}

function freeLabel(free: boolean | null): string {
  if (free === true) return t.freeYes;
  return free === false ? t.freeNo : t.freeUnknown;
}

function OrgCard({ org }: { org: Organization }) {
  return (
    <Card>
      <H2>{org.name}</H2>
      <Text style={s.meta}>
        {typeLabel(org.type)} · {org.city} · {freeLabel(org.free)}
      </Text>
      <P>{org.description}</P>
      {org.address ? (
        <P muted small>
          {org.address}
        </P>
      ) : null}
      {org.hours ? (
        <P muted small>
          {t.hours}: {org.hours}
        </P>
      ) : null}
      {org.teamList || org.verified
        ? (org.phones ?? []).map((phone) => (
            <Btn
              key={phone}
              testID={`org-call-${org.id}`}
              label={`${t.call} ${phone}`}
              onPress={() => void Linking.openURL(telHref(phone))}
            />
          ))
        : null}
      <Row>
        {org.facebook ? <Btn kind="secondary" label={t.facebook} onPress={() => void Linking.openURL(org.facebook ?? '')} /> : null}
        {org.website ? <Btn kind="secondary" label={t.website} onPress={() => void Linking.openURL(org.website ?? '')} /> : null}
        {org.teamList ? null : (
          <Btn kind="ghost" label={`${t.source} (${t.unverified})`} onPress={() => void Linking.openURL(org.sourceUrl)} />
        )}
      </Row>
    </Card>
  );
}

export default function Organizations() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<string | null>(null);
  const [freeOnly, setFreeOnly] = useState(false);
  const types = useMemo(() => orgTypes(organizations), []);
  const shown = useMemo(
    () => filterOrganizations(organizations, { query, type, freeOnly }),
    [query, type, freeOnly],
  );

  return (
    <Screen title={t.title} draft>
      {/* Тусламжийн утас (1800-2000) үргэлж хамгийн дээр. */}
      <HotlineCard />
      <P>{t.intro}</P>
      <Card tone="soft">
        <P small>{t.note}</P>
      </Card>
      <TextInput
        testID="org-search"
        value={query}
        onChangeText={setQuery}
        placeholder={t.search}
        placeholderTextColor={colors.muted}
        accessibilityLabel={t.search}
        style={s.input}
      />
      <View style={s.chips}>
        <Chip label={t.all} selected={type === null} onPress={() => setType(null)} />
        {types.map((x) => (
          <Chip key={x} label={typeLabel(x)} selected={type === x} onPress={() => setType(x)} />
        ))}
        <Chip label={t.freeOnly} selected={freeOnly} onPress={() => setFreeOnly((v) => !v)} />
      </View>
      {shown.length === 0 ? <P muted>{t.empty}</P> : null}
      {shown.map((o) => (
        <OrgCard key={o.id} org={o} />
      ))}
      <Btn kind="secondary" label={ui.common.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Screen>
  );
}

const s = StyleSheet.create({
  meta: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  input: {
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    fontFamily: fonts.body,
    fontSize: font.md,
    color: colors.text,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
