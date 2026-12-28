// src/components/schedule/SubjectPickerModal.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getBuildings, getRooms, searchTeachers } from "../../api/schedule";
import type { Building, Group, Room, Teacher } from "../../api/types";
import {
  colors,
  fontScaleCaps,
  fonts,
  minTouchTarget,
  radii,
  spacing,
} from "../../constants/theme";
import type { ScheduleSubject } from "../../types/schedule";
import { AppModal } from "../AppModal";
import { describeRequestError, getErrorSummary } from "../../utils/apiError";
import {
  makeGroupSubject,
  makeRoomSubject,
  makeTeacherSubject,
} from "../../utils/subjects";

const TABS = [
  { key: "group", label: "Группа" },
  { key: "teacher", label: "Преподаватели" },
  { key: "room", label: "Аудитории" },
] as const;

export type SubjectPickerTab = (typeof TABS)[number]["key"];
type TabKey = SubjectPickerTab;

function buildingLabel(building: Building): string {
  if (!building.building) return "Без корпуса";
  if (building.building === "-") return "Прочее";
  return building.building;
}

type Props = {
  visible: boolean;
  active: ScheduleSubject | null;
  group: Group | null;
  /** Вкладка, с которой открыть пикер (иконки преподавателя/аудитории). */
  initialTab?: SubjectPickerTab;
  onClose: () => void;
  onSelect: (subject: ScheduleSubject) => void;
};

export function SubjectPickerModal({
  visible,
  active,
  group,
  initialTab,
  onClose,
  onSelect,
}: Props) {
  const [tab, setTab] = useState<TabKey>(
    initialTab ?? active?.kind ?? "group",
  );
  const insets = useSafeAreaInsets();

  // Компонент монтируется при открытии модалки (см. ScheduleScreen),
  // поэтому начальный tab всегда соответствует активному субъекту.

  return (
    <AppModal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.handle} />
          <View style={styles.sheetHeader}>
            <View style={styles.sheetTitleWrap}>
              <Text style={styles.sheetTitle}>Расписание для</Text>
              <Text style={styles.sheetCurrent} numberOfLines={1}>
                {active?.title ?? "не выбрано"}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Закрыть"
              style={styles.close}
            >
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.tabs}>
            {TABS.map((item) => (
              <Pressable
                key={item.key}
                onPress={() => setTab(item.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === item.key }}
                style={[styles.tab, tab === item.key && styles.tabActive]}
              >
                <Text
                  maxFontSizeMultiplier={fontScaleCaps.compact}
                  style={[
                    styles.tabText,
                    tab === item.key && styles.tabTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.content}>
            {tab === "group" ? (
              <GroupTab
                group={group}
                active={active}
                onClose={onClose}
                onSelect={onSelect}
              />
            ) : tab === "teacher" ? (
              <TeacherTab active={active} onSelect={onSelect} />
            ) : (
              <RoomTab active={active} onSelect={onSelect} />
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </AppModal>
  );
}

type GroupTabProps = {
  group: Group | null;
  active: ScheduleSubject | null;
  onClose: () => void;
  onSelect: (subject: ScheduleSubject) => void;
};

function GroupTab({ group, active, onClose, onSelect }: GroupTabProps) {
  const router = useRouter();

  const goToProfile = () => {
    onClose();
    router.navigate("/profile");
  };

  if (!group) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>Группа не выбрана</Text>
        <Text style={styles.emptyText}>
          Выберите факультет, курс и группу в профиле.
        </Text>
        <Pressable
          onPress={goToProfile}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.pressed,
          ]}
        >
          <Text
            maxFontSizeMultiplier={fontScaleCaps.text}
            style={styles.primaryText}
          >
            Перейти в профиль
          </Text>
        </Pressable>
      </View>
    );
  }

  const isActive = active?.kind === "group" && active.uid === group.UID;

  return (
    <ScrollView
      style={styles.tabBody}
      contentContainerStyle={styles.groupTab}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text
        maxFontSizeMultiplier={fontScaleCaps.text}
        style={styles.groupName}
      >
        {group.group}
      </Text>
      {group.speciality ? (
        <Text
          maxFontSizeMultiplier={fontScaleCaps.text}
          style={styles.groupSpeciality}
        >
          {group.speciality}
        </Text>
      ) : null}

      <Pressable
        onPress={() => onSelect(makeGroupSubject(group))}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.primaryButton,
          pressed && styles.pressed,
        ]}
      >
        <Text
          maxFontSizeMultiplier={fontScaleCaps.text}
          style={styles.primaryText}
        >
          {isActive ? "Показать расписание" : "Выбрать эту группу"}
        </Text>
      </Pressable>

      <Pressable
        onPress={goToProfile}
        accessibilityRole="button"
        style={styles.secondaryButton}
      >
        <Text
          maxFontSizeMultiplier={fontScaleCaps.text}
          style={styles.secondaryText}
        >
          Изменить группу в профиле
        </Text>
      </Pressable>
    </ScrollView>
  );
}

type SubjectTabProps = {
  active: ScheduleSubject | null;
  onSelect: (subject: ScheduleSubject) => void;
};

function TeacherTab({ active, onSelect }: SubjectTabProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const trimmed = query.trim();

  const retrySearch = () => {
    setError(null);
    setLoading(true);
    setRetryNonce((value) => value + 1);
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);

    if (value.trim().length < 2) {
      setResults([]);
      setError(null);
      setLoading(false);
    } else {
      setError(null);
      setLoading(true);
    }
  };

  useEffect(() => {
    if (trimmed.length < 2) return;

    let isActive = true;

    const timer = setTimeout(() => {
      searchTeachers(trimmed)
        .then((res) => {
          if (!isActive) return;
          setResults(res.teachers);
          setError(null);
        })
        .catch((err) => {
          if (!isActive) return;
          console.warn(
            "[subject-picker] teachers search failed",
            getErrorSummary(err),
          );
          setResults([]);
          setError(
            describeRequestError(err, "Не удалось найти преподавателей"),
          );
        })
        .finally(() => {
          if (isActive) setLoading(false);
        });
    }, 300);

    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [trimmed, retryNonce]);

  return (
    <View style={styles.tabBody}>
      <TextInput
        value={query}
        onChangeText={handleQueryChange}
        placeholder="Фамилия или ФИО"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
        returnKeyType="search"
        maxFontSizeMultiplier={fontScaleCaps.text}
        accessibilityLabel="Поиск преподавателя по фамилии или ФИО"
      />

      {trimmed.length < 2 ? (
        <Text style={styles.hint}>Введите минимум 2 символа</Text>
      ) : loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : error ? (
        <View style={styles.errorBlock}>
          <Text style={styles.error}>{error}</Text>
          <Pressable
            onPress={retrySearch}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.retryButtonText}>Повторить</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.UID}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>Ничего не найдено</Text>
          }
          renderItem={({ item }) => {
            const isActive =
              active?.kind === "teacher" && active.uid === item.UID;
            return (
              <Pressable
                onPress={() => onSelect(makeTeacherSubject(item))}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={item.teacher}
                style={({ pressed }) => [
                  styles.row,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.rowText}>
                  <Text
                    maxFontSizeMultiplier={fontScaleCaps.text}
                    style={styles.rowTitle}
                    numberOfLines={1}
                  >
                    {item.teacher}
                  </Text>
                </View>
                {isActive ? (
                  <Ionicons name="checkmark" size={18} color={colors.primary} />
                ) : null}
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

function RoomTab({ active, onSelect }: SubjectTabProps) {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [selectedBuilding, setSelectedBuilding] = useState<Building | null>(
    null,
  );
  const [rooms, setRooms] = useState<Room[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const requestSeq = useRef(0);

  const retryBuildings = () => {
    setError(null);
    setLoading(true);
    setRetryNonce((value) => value + 1);
  };

  useEffect(() => {
    let isActive = true;

    getBuildings()
      .then((res) => {
        if (!isActive) return;
        setBuildings(res.buildings);
        setError(null);
      })
      .catch((err) => {
        if (!isActive) return;
        console.warn(
          "[subject-picker] buildings load failed",
          getErrorSummary(err),
        );
        setError(describeRequestError(err, "Не удалось загрузить корпуса"));
      })
      .finally(() => {
        if (isActive) setLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [retryNonce]);

  const openBuilding = async (building: Building) => {
    const seq = ++requestSeq.current;
    setSelectedBuilding(building);
    setRooms([]);
    setQuery("");
    setError(null);
    setLoading(true);

    try {
      const res = await getRooms(building.bui_id);
      if (seq !== requestSeq.current) return;
      setRooms(res.rooms.filter((room) => room.room && room.room !== "-"));
    } catch (err) {
      if (seq !== requestSeq.current) return;
      console.warn(
        "[subject-picker] rooms load failed",
        getErrorSummary(err),
      );
      setError(describeRequestError(err, "Не удалось загрузить аудитории"));
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  };

  const goBack = () => {
    requestSeq.current += 1;
    setSelectedBuilding(null);
    setRooms([]);
    setQuery("");
    setError(null);
    setLoading(false);
  };

  const filteredRooms = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return rooms;
    return rooms.filter((room) =>
      room.room.toLowerCase().includes(normalized),
    );
  }, [rooms, query]);

  if (selectedBuilding) {
    const buildingName = buildingLabel(selectedBuilding);

    return (
      <View style={styles.tabBody}>
        <View style={styles.buildingHeader}>
          <Pressable
            onPress={goBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Все корпуса"
            style={styles.back}
          >
            <Ionicons name="chevron-back" size={18} color={colors.primary} />
            <Text style={styles.backText}>Все корпуса</Text>
          </Pressable>
          <Text style={styles.buildingTitle} numberOfLines={1}>
            {buildingName}
          </Text>
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Поиск аудитории"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
          maxFontSizeMultiplier={fontScaleCaps.text}
          accessibilityLabel="Поиск аудитории"
        />

        {loading ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : error ? (
          <View style={styles.errorBlock}>
            <Text style={styles.error}>{error}</Text>
            <Pressable
              onPress={() => void openBuilding(selectedBuilding)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.retryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.retryButtonText}>Повторить</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={filteredRooms}
            keyExtractor={(item) => String(item.room_id)}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <Text style={styles.emptyText}>Аудитории не найдены</Text>
            }
            renderItem={({ item }) => {
              const isActive =
                active?.kind === "room" && active.roomId === item.room_id;
              return (
                <Pressable
                  onPress={() => onSelect(makeRoomSubject(item, buildingName))}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={[
                    item.room,
                    item.room_type && item.room_type !== "-"
                      ? item.room_type
                      : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.rowText}>
                    <Text
                      maxFontSizeMultiplier={fontScaleCaps.text}
                      style={styles.rowTitle}
                      numberOfLines={1}
                    >
                      {item.room}
                    </Text>
                    {item.room_type && item.room_type !== "-" ? (
                      <Text
                        maxFontSizeMultiplier={fontScaleCaps.text}
                        style={styles.rowSubtitle}
                      >
                        {item.room_type}
                      </Text>
                    ) : null}
                  </View>
                  {isActive ? (
                    <Ionicons name="checkmark" size={18} color={colors.primary} />
                  ) : null}
                </Pressable>
              );
            }}
          />
        )}
      </View>
    );
  }

  return (
    <View style={styles.tabBody}>
      {loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : error ? (
        <View style={styles.errorBlock}>
          <Text style={styles.error}>{error}</Text>
          <Pressable
            onPress={retryBuildings}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.retryButtonText}>Повторить</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={buildings}
          keyExtractor={(item) => String(item.bui_id)}
          showsVerticalScrollIndicator={false}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>Корпуса не найдены</Text>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => openBuilding(item)}
              accessibilityRole="button"
              accessibilityLabel={buildingLabel(item)}
              accessibilityHint="Открыть список аудиторий"
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={styles.rowLead}>
                <Ionicons
                  name="business-outline"
                  size={18}
                  color={colors.primary}
                />
              </View>
              <View style={styles.rowText}>
                <Text
                  maxFontSizeMultiplier={fontScaleCaps.text}
                  style={styles.rowTitle}
                  numberOfLines={1}
                >
                  {buildingLabel(item)}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.overlay,
  },
  sheet: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    height: "82%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  handle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.border,
    marginBottom: spacing.sm,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  sheetTitleWrap: { flex: 1, paddingRight: 12 },
  sheetTitle: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  sheetCurrent: {
    fontFamily: fonts.headingSemibold,
    fontSize: 18,
    lineHeight: 23,
    color: colors.text,
    marginTop: 2,
  },
  close: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  tabs: {
    flexDirection: "row",
    backgroundColor: colors.surfaceMuted,
    borderRadius: 10,
    padding: 3,
  },
  tab: {
    flex: 1,
    minHeight: minTouchTarget,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  tabActive: { backgroundColor: colors.surface },
  tabText: {
    fontFamily: fonts.bodySemibold,
    fontSize: 12,
    color: colors.textSecondary,
  },
  tabTextActive: { color: colors.primary },
  content: { flex: 1, paddingTop: 12 },
  tabBody: { flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.text,
    minHeight: minTouchTarget,
  },
  hint: {
    fontFamily: fonts.body,
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 12,
    textAlign: "center",
  },
  loader: { marginTop: 24, alignSelf: "center" },
  error: {
    fontFamily: fonts.body,
    color: colors.danger,
    fontSize: 13,
    marginTop: 12,
    textAlign: "center",
  },
  errorBlock: {
    marginTop: spacing.sm,
    alignItems: "center",
    paddingHorizontal: spacing.md,
  },
  retryButton: {
    marginTop: spacing.sm,
    minHeight: 40,
    justifyContent: "center",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
  },
  retryButtonText: {
    fontFamily: fonts.bodySemibold,
    color: colors.primary,
    fontSize: 13,
  },
  list: { flex: 1, marginTop: 8 },
  listContent: { paddingBottom: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  rowLead: {
    width: 28,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  rowText: { flex: 1, paddingRight: 8 },
  rowTitle: { fontFamily: fonts.body, fontSize: 15, color: colors.text },
  rowSubtitle: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  pressed: { opacity: 0.7 },
  empty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  emptyTitle: {
    fontFamily: fonts.headingSemibold,
    fontSize: 16,
    color: colors.text,
    marginBottom: 6,
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textMuted,
    textAlign: "center",
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 22,
    paddingVertical: 12,
    paddingHorizontal: spacing.xl + spacing.xs,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
  primaryText: {
    fontFamily: fonts.bodySemibold,
    color: colors.onPrimary,
    fontSize: 15,
  },
  secondaryButton: {
    minHeight: minTouchTarget,
    justifyContent: "center",
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 4,
  },
  secondaryText: {
    fontFamily: fonts.bodySemibold,
    color: colors.primary,
    fontSize: 14,
  },
  groupTab: { paddingBottom: spacing.md },
  groupName: {
    fontFamily: fonts.heading,
    fontSize: 22,
    lineHeight: 28,
    color: colors.text,
    marginTop: 8,
  },
  groupSpeciality: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 6,
    lineHeight: 18,
  },
  buildingHeader: { marginBottom: 4 },
  back: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    minHeight: minTouchTarget,
    paddingVertical: 4,
  },
  backText: {
    fontFamily: fonts.bodySemibold,
    color: colors.primary,
    fontSize: 13,
  },
  buildingTitle: {
    fontFamily: fonts.headingSemibold,
    fontSize: 18,
    lineHeight: 23,
    color: colors.text,
    marginTop: 2,
    marginBottom: 8,
  },
});
