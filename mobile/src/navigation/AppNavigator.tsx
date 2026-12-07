import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator, BottomTabBarProps } from '@react-navigation/bottom-tabs';
import LoginScreen from '../screens/LoginScreen';
import DashboardScreen from '../screens/DashboardScreen';
import HabitsScreen from '../screens/HabitsScreen';
import CreateHabitScreen from '../screens/CreateHabitScreen';
import HabitDetailScreen from '../screens/HabitDetailScreen';
import FeedbackScreen from '../screens/FeedbackScreen';
import RemindersScreen from '../screens/RemindersScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import ProfileScreen from '../screens/ProfileScreen';
import DigestScreen from '../screens/DigestScreen';
import NotificationFeedScreen from '../screens/NotificationFeedScreen';
import PrivacyScreen from '../screens/PrivacyScreen';
import BreathingScreen from '../screens/BreathingScreen';
import CrisisScreen from '../screens/CrisisScreen';
import ExperimentsScreen from '../screens/ExperimentsScreen';
import ExperimentEditScreen from '../screens/ExperimentEditScreen';
import AdminScreen from '../screens/AdminScreen';
import { getLocale } from '../services/i18n';
import { hapticTap } from '../services/haptics';
import { colors, elevation, radius, spacing, typography } from '../theme';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

/** Tabs at the root of the signed-in experience. The 4 tab screens are
 * Dashboard, Habits, Feedback, Profile. All other destinations (CreateHabit,
 * HabitDetail, etc.) stack on top of the active tab via the root stack. */
export type MainTabParamList = {
    DashboardTab: undefined;
    HabitsTab: undefined;
    ExperimentsTab: undefined;
    FeedbackTab: { habitId?: string } | undefined;
    ProfileTab: undefined;
};

export type RootStackParamList = {
    Onboarding: undefined;
    Login: undefined;
    Main: undefined;
    CreateHabit: { habitId?: string } | undefined;
    HabitDetail: { habitId: string; title: string };
    Feedback: { habitId?: string };
    Reminders: undefined;
    Profile: undefined;
    Digest: undefined;
    NotificationFeed: undefined;
    Privacy: undefined;
    Breathing: undefined;
    Crisis: undefined;
    ExperimentEdit: { id?: string; retestOf?: string };
    Admin: undefined;
    // Aliases preserved so any deep-link or in-app navigation still resolves
    // — Dashboard/Habits buttons just bounce to the tab.
    Dashboard: undefined;
    Habits: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const navTheme = {
    ...DefaultTheme,
    dark: true,
    colors: {
        ...DefaultTheme.colors,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        primary: colors.primary,
        border: colors.border,
        notification: colors.primary,
    },
};

/** Wrapper kept for backward compatibility with the prior stack-based shell.
 * Profile access is now the bottom-tab pill, so we no longer add a header
 * right button — the duplicate entry point would confuse jury / first-time
 * users. Other per-screen header tweaks could live here in the future. */
function DashboardWithHeader(props: any) {
    return <DashboardScreen {...props} />;
}

interface TabItem {
    name: keyof MainTabParamList;
    icon: string;
    en: string;
    tr: string;
}

const TAB_ITEMS: TabItem[] = [
    { name: 'DashboardTab', icon: '🏠', en: 'Home', tr: 'Ana sayfa' },
    { name: 'HabitsTab', icon: '📋', en: 'Habits', tr: 'Alışkanlıklar' },
    { name: 'ExperimentsTab', icon: '🧪', en: 'Experiments', tr: 'Deneyler' },
    { name: 'FeedbackTab', icon: '🤖', en: 'AI', tr: 'AI' },
    { name: 'ProfileTab', icon: '👤', en: 'Profile', tr: 'Profil' },
];

/** Custom tab bar. Default RN tab bar relies on react-native-vector-icons
 * or react-native-svg for crisp icons — using emoji keeps the bundle clean
 * and matches the rest of the app's iconography (CATEGORY_ICON map).
 *
 * Visual treatment: floating capsule pinned 12px above the home-indicator
 * area. The active tab shows a soft primary-tinted pill behind the icon,
 * which travels horizontally as the user switches tabs. Inactive icons
 * dim to 48% so the active state pops without competing labels. */
function ReveilTabBar({ state, navigation }: BottomTabBarProps) {
    const tr = getLocale() === 'tr';
    return (
        <View style={tabBarStyles.outer}>
            <View style={tabBarStyles.bar}>
                {state.routes.map((route, idx) => {
                    const focused = state.index === idx;
                    const meta = TAB_ITEMS.find((t) => t.name === route.name);
                    if (!meta) return null;
                    const onPress = () => {
                        hapticTap();
                        const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                        if (!focused && !event.defaultPrevented) {
                            navigation.navigate(route.name as never);
                        }
                    };
                    return (
                        <Pressable
                            key={route.key}
                            onPress={onPress}
                            accessibilityRole="button"
                            accessibilityState={{ selected: focused }}
                            accessibilityLabel={tr ? meta.tr : meta.en}
                            style={tabBarStyles.item}
                        >
                            <View
                                style={[
                                    tabBarStyles.iconPill,
                                    focused ? tabBarStyles.iconPillActive : null,
                                ]}
                            >
                                <Text
                                    style={[
                                        tabBarStyles.icon,
                                        { opacity: focused ? 1 : 0.48 },
                                    ]}
                                >
                                    {meta.icon}
                                </Text>
                            </View>
                            <Text
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                minimumFontScale={0.8}
                                style={[
                                    tabBarStyles.label,
                                    {
                                        color: focused ? colors.primary : colors.textMuted,
                                        fontWeight: focused ? '700' : '500',
                                    },
                                ]}
                            >
                                {tr ? meta.tr : meta.en}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

const tabBarStyles = StyleSheet.create({
    outer: {
        // Sit on top of the system home-indicator area instead of being flush.
        paddingHorizontal: spacing.m,
        paddingBottom: spacing.m,
        paddingTop: spacing.xs,
        backgroundColor: 'transparent',
    },
    bar: {
        flexDirection: 'row',
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
        paddingVertical: spacing.s,
        paddingHorizontal: spacing.xs,
        ...elevation.md,
    },
    item: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.xxs,
        minHeight: 56, // 44px touch target + label
    },
    iconPill: {
        paddingHorizontal: spacing.m,
        paddingVertical: 6,
        borderRadius: radius.pill,
        backgroundColor: 'transparent',
    },
    iconPillActive: {
        backgroundColor: colors.primarySoft,
    },
    icon: {
        fontSize: 20,
        textAlign: 'center',
    },
    label: {
        ...typography.micro,
        marginTop: 2,
        fontWeight: '500',
    },
});

function MainTabs() {
    return (
        <Tab.Navigator
            tabBar={(props) => <ReveilTabBar {...props} />}
            screenOptions={{
                headerStyle: { backgroundColor: colors.surface },
                headerTitleStyle: { color: colors.text },
                headerTintColor: colors.primary,
            }}
        >
            <Tab.Screen name="DashboardTab" component={DashboardWithHeader} options={{ title: 'Reveil' }} />
            <Tab.Screen
                name="HabitsTab"
                component={HabitsScreen}
                options={{ title: getLocale() === 'tr' ? 'Alışkanlıklar' : 'Habits' }}
            />
            <Tab.Screen
                name="ExperimentsTab"
                component={ExperimentsScreen}
                options={{ title: getLocale() === 'tr' ? 'Deneyler' : 'Experiments' }}
            />
            <Tab.Screen
                name="FeedbackTab"
                component={FeedbackScreen}
                options={{ title: getLocale() === 'tr' ? 'AI Koç' : 'AI Coach' }}
            />
            <Tab.Screen
                name="ProfileTab"
                component={ProfileScreen}
                options={{ title: getLocale() === 'tr' ? 'Profil' : 'Profile' }}
            />
        </Tab.Navigator>
    );
}

interface Props {
    initialRoute: keyof RootStackParamList;
}

export default function AppNavigator({ initialRoute }: Props) {
    // The auth flow (Onboarding → Login) sits at the root of the stack; once
    // signed in, navigate.replace('Main') hands over to the tab navigator.
    // Older `initialRoute='Dashboard'` calls remap to Main so existing
    // notification deep-links keep working.
    const mappedInitial: keyof RootStackParamList =
        initialRoute === 'Dashboard' || initialRoute === 'Habits' ? 'Main' : initialRoute;
    return (
        <NavigationContainer ref={navigationRef} theme={navTheme}>
            <Stack.Navigator
                initialRouteName={mappedInitial}
                screenOptions={{
                    headerStyle: { backgroundColor: colors.surface },
                    headerTitleStyle: { color: colors.text },
                    headerTintColor: colors.primary,
                    contentStyle: { backgroundColor: colors.background },
                }}
            >
                <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ headerShown: false }} />
                <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
                <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
                <Stack.Screen
                    name="CreateHabit"
                    component={CreateHabitScreen}
                    options={({ route }) => ({ title: route.params?.habitId ? 'Edit Habit' : 'New Habit' })}
                />
                <Stack.Screen
                    name="HabitDetail"
                    component={HabitDetailScreen}
                    options={({ route }) => ({ title: route.params.title })}
                />
                {/* Stack-level Feedback kept so deep-links / "AI feedback" buttons that
                    pass a habitId still work as a modal route on top of the tabs. */}
                <Stack.Screen name="Feedback" component={FeedbackScreen} options={{ title: 'AI Feedback' }} />
                <Stack.Screen name="Reminders" component={RemindersScreen} options={{ title: 'Reminders' }} />
                <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
                <Stack.Screen name="Digest" component={DigestScreen} options={{ title: 'Weekly digest' }} />
                <Stack.Screen name="NotificationFeed" component={NotificationFeedScreen} options={{ title: 'Notifications' }} />
                <Stack.Screen name="Privacy" component={PrivacyScreen} options={{ title: 'Privacy' }} />
                <Stack.Screen name="Breathing" component={BreathingScreen} options={{ title: '' }} />
                <Stack.Screen name="Crisis" component={CrisisScreen} options={{ title: '' }} />
                <Stack.Screen
                    name="ExperimentEdit"
                    component={ExperimentEditScreen}
                    options={{ title: getLocale() === 'tr' ? 'Deney' : 'Experiment' }}
                />
                <Stack.Screen name="Admin" component={AdminScreen} options={{ title: 'Admin' }} />
                {/* Legacy alias screens — preserved so any in-app navigate('Dashboard')
                    or navigate('Habits') call still resolves. They simply push the
                    Main tab navigator and switch focus via initialParams. */}
                <Stack.Screen name="Dashboard" component={MainTabs} options={{ headerShown: false }} />
                <Stack.Screen name="Habits" component={MainTabs} options={{ headerShown: false }} />
            </Stack.Navigator>
        </NavigationContainer>
    );
}
