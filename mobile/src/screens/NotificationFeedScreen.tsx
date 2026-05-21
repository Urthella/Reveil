import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import { notificationFeedService, NotificationFeedItem } from '../services/notifications';
import { getLocale } from '../services/i18n';
import { colors, radius, spacing, typography } from '../theme';

const KIND_ICON: Record<NotificationFeedItem['kind'], string> = {
    reminder: '⏰',
    digest: '📅',
    test: '🧪',
};

const KIND_TONE: Record<NotificationFeedItem['kind'], string> = {
    reminder: 'primarySoft',
    digest: 'successSoft',
    test: 'warningSoft',
};

export default function NotificationFeedScreen() {
    const [items, setItems] = useState<NotificationFeedItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const load = useCallback(async () => {
        try {
            const data = await notificationFeedService.list();
            setItems(data);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            setLoading(true);
            load();
        }, [load]),
    );

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={colors.primary} />
            </View>
        );
    }

    const tr = getLocale() === 'tr';

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <FlatList
                data={items}
                keyExtractor={(it) => it.id}
                contentContainerStyle={styles.content}
                ItemSeparatorComponent={() => <View style={{ height: spacing.s }} />}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => {
                            setRefreshing(true);
                            load();
                        }}
                        tintColor={colors.primary}
                    />
                }
                renderItem={({ item }) => {
                    const iconBg = (colors as any)[KIND_TONE[item.kind]] ?? colors.surfaceAlt;
                    return (
                        <Card>
                            <View style={styles.row}>
                                <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
                                    <Text style={styles.icon}>{KIND_ICON[item.kind] ?? '🔔'}</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={typography.bodyStrong}>{item.title}</Text>
                                    <Text style={[typography.body, { marginTop: spacing.xxs }]}>{item.body}</Text>
                                    <View style={styles.metaRow}>
                                        <Text style={typography.micro}>
                                            {new Date(item.sentAt).toLocaleString()}
                                        </Text>
                                        <View style={styles.dot} />
                                        <Text style={[typography.micro, { color: colors.primary }]}>
                                            {item.kind.toUpperCase()}
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        </Card>
                    );
                }}
                ListEmptyComponent={
                    <EmptyState
                        icon="🔔"
                        title={tr ? 'Henüz bildirim yok' : 'No notifications yet'}
                        body={tr
                            ? 'Hatırlatmalar ve haftalık özet burada görünecek.'
                            : 'Reminders and weekly digests will appear here.'}
                    />
                }
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
    content: { padding: spacing.l, gap: spacing.s, paddingBottom: spacing.xxl },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.m },
    iconWrap: {
        width: 44,
        height: 44,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
    },
    icon: { fontSize: 22 },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        marginTop: spacing.xs,
    },
    dot: {
        width: 3,
        height: 3,
        borderRadius: 999,
        backgroundColor: colors.textMuted,
        opacity: 0.6,
    },
});
