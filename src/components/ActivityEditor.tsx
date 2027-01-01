"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Box, Typography, Button, CircularProgress, Dialog, DialogTitle, DialogContent, DialogActions } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckIcon from "@mui/icons-material/Check";
import EditIcon from "@mui/icons-material/Edit";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import { useRouter } from "next/navigation";
import { useGuardedPush, useUnsavedChanges } from "@/lib/unsavedChanges";
import * as activitiesService from "@/services/activitiesService";
import * as activityTestsService from "@/services/activityTestsService";
import MultipleTabsEditor from "@/components/MultipleTabsEditor";
import MonacoEditor from "@/components/MonacoEditor";
import ConfirmDialog, { type Question } from "@/components/ConfirmDialog";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { markdownSx } from "@/theme/markdown";
import {
  languageOptions, isKnownLanguage, toVersionedLanguage, getFileExtension,
  getMainFile, getMonacoLanguage, getTestCodeForLanguage,
} from "@/utils/constants";
import { FILE_DISPLAY_MODE, type FileDisplayMode, type Category, type Activity, type IOTest } from "@/types";
import CustomSnackbar from "@/components/CustomSnackbar";
import Select from "@/components/Select";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";
import { apiErrorText } from "@/utils/apiErrors";
import { renamedFiles, withNames } from "@/utils/files";
import { byName } from "@/utils/sort";

// ─── Language badge ────────────────────────────────────────────────────────────

const LANG_COLORS: Record<string, string> = {
  python: "#3572A5", java: "#B07219", c: "#555", cpp: "#F34B7D",
  javascript: "#c4a000", haskell: "#5E5186", go: "#00ACD7", rust: "#CE4A00",
};

function LangBadge({ lang }: { lang: string }) {
  const base = lang.split("_")[0].toLowerCase();
  const color = LANG_COLORS[base] || "#888";
  const label = languageOptions.find((o) => o.value === lang)?.label || lang;
  return (
    <Box sx={{
      display: "inline-flex", alignItems: "center",
      background: `${color}22`, color, borderRadius: "5px",
      padding: "2px 8px", fontSize: "11px", fontWeight: 700,
    }}>
      {label}
    </Box>
  );
}

// ─── Tab bar ──────────────────────────────────────────────────────────────────

const TABS = ["Enunciado", "Código inicial", "Tests y corrección"] as const;
type TabId = typeof TABS[number];

function TabBar({ active, onChange, disabledTabs, t }: {
  active: TabId;
  onChange: (t: TabId) => void;
  disabledTabs?: TabId[];
  t: typeof lightTokens;
}) {
  return (
    <Box sx={{ display: "flex", borderBottom: `1px solid ${t.border}`, px: "20px", flexShrink: 0 }}>
      {TABS.map((tab) => {
        const isActive = tab === active;
        const isDisabled = disabledTabs?.includes(tab);
        return (
          <Box
            key={tab}
            component="button"
            disabled={isDisabled}
            aria-pressed={isActive}
            onClick={() => onChange(tab)}
            title={isDisabled ? "Guardá la actividad primero" : undefined}
            sx={{
              background: "none", border: "none", fontFamily: "inherit",
              px: "4px", py: "12px", mr: "24px", fontSize: "13px", fontWeight: 600,
              color: isDisabled ? t.textSoft : isActive ? t.blue : t.textMuted,
              borderBottom: isActive ? `2px solid ${t.blue}` : "2px solid transparent",
              cursor: isDisabled ? "not-allowed" : "pointer",
              transition: "color 0.12s, border-color 0.12s",
              userSelect: "none",
            }}
          >
            {tab}
            {isDisabled && (
              <Box component="span" sx={{ ml: "6px", fontSize: "10px", color: t.textSoft }}>
                (guardá primero)
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
}

// ─── Pill segmented toggle ─────────────────────────────────────────────────────

function PillToggle<T extends string>({ options, value, onChange, t }: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
  t: typeof lightTokens;
}) {
  return (
    <Box sx={{ display: "flex", background: t.surface2, borderRadius: "8px", padding: "3px", gap: "2px" }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Box
            key={o.value}
            onClick={() => onChange(o.value)}
            sx={{
              px: "14px", py: "5px", borderRadius: "6px", fontSize: "12px", fontWeight: 600,
              background: active ? t.surface : "transparent",
              color: active ? t.text : t.textMuted,
              boxShadow: active ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
              cursor: "pointer", transition: "background 0.12s, color 0.12s", userSelect: "none",
            }}
          >
            {o.label}
          </Box>
        );
      })}
    </Box>
  );
}

// ─── IO Tests panel ───────────────────────────────────────────────────────────

/** The test being written: a new one, or the one with this id. */
type TestDraft = { id: number | null; name: string; test_in: string; test_out: string };
const EMPTY_DRAFT: TestDraft = { id: null, name: "", test_in: "", test_out: "" };

function hasChanges(draft: TestDraft, ioTests: IOTest[]) {
  const saved = ioTests.find((test) => test.id === draft.id) ?? EMPTY_DRAFT;
  return draft.name !== saved.name || draft.test_in !== saved.test_in || draft.test_out !== saved.test_out;
}

function IOTestsPanel({ ioTests, draft, setDraft, onSave, onDelete, t }: {
  ioTests: IOTest[];
  draft: TestDraft; setDraft: React.Dispatch<React.SetStateAction<TestDraft>>;
  onSave: () => Promise<void>; onDelete: (test: IOTest) => void;
  t: typeof lightTokens;
}) {
  const [adding, setAdding] = useState(false);
  const editingId = draft.id;
  const newTest = draft;
  const setNewTest = setDraft;
  const clear = () => setDraft(EMPTY_DRAFT);

  const handleAdd = async () => {
    setAdding(true);
    try { await onSave(); } finally { setAdding(false); }
  };

  const cellSx = {
    fontSize: "13px", color: t.text, borderBottom: `1px solid ${t.border}`, py: "10px", px: "12px",
  };
  const headSx = {
    ...cellSx, fontWeight: 700, fontSize: "11px", color: t.textMuted,
    textTransform: "uppercase" as const, letterSpacing: "0.6px", background: t.surface2,
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Add row */}
      <Box sx={{ display: "grid", gridTemplateColumns: "22% 37% 37% 4%", gap: "8px", alignItems: "end" }}>
        {[
          { label: "Nombre", key: "name", ph: "ej. test1", mono: false },
          { label: "Entrada", key: "test_in", ph: "stdin…", mono: true },
          { label: "Salida esperada", key: "test_out", ph: "stdout…", mono: true },
        ].map(({ label, key, ph, mono }) => (
          <Box key={key} sx={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <Box sx={{ fontSize: "11px", fontWeight: 700, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.5px" }}>{label}</Box>
            <Box
              component={key === "name" ? "input" : "textarea"}
              value={newTest[key as "name" | "test_in" | "test_out"]}
              onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                setNewTest((p) => ({ ...p, [key]: e.target.value }))
              }
              placeholder={ph}
              rows={key === "name" ? undefined : 2}
              sx={{
                width: "100%", padding: "7px 10px", fontSize: "13px",
                fontFamily: mono ? "var(--font-jetbrains-mono, monospace)" : "inherit",
                color: t.text, background: t.surface2, border: `1px solid ${t.border}`,
                borderRadius: "7px", outline: "none", resize: "vertical", boxSizing: "border-box",
                "&:focus": { borderColor: t.blue },
              }}
            />
          </Box>
        ))}
        <Box
          component="button"
          onClick={handleAdd}
          disabled={adding || !newTest.name.trim()}
          aria-label={editingId === null ? "Agregar test" : "Guardar test"}
          title={editingId === null ? "Agregar test" : "Guardar test"}
          sx={{
            display: "flex", alignItems: "center", justifyContent: "center",
            background: t.blue, color: "#fff", border: "none", borderRadius: "7px",
            height: "32px", width: "32px", cursor: adding ? "default" : "pointer",
            opacity: (adding || !newTest.name.trim()) ? 0.5 : 1, alignSelf: "flex-end",
          }}
        >
          {editingId === null ? <AddIcon sx={{ fontSize: 16 }} /> : <CheckIcon sx={{ fontSize: 16 }} />}
        </Box>
      </Box>
      {editingId !== null && (
        <Typography sx={{ fontSize: "13px", color: t.textMuted }}>
          Editando un test.{" "}
          <Box component="button" onClick={clear} sx={{ background: "none", border: "none", padding: 0, color: t.blue, fontSize: "13px", fontFamily: "inherit", fontWeight: 600, cursor: "pointer" }}>
            Cancelar
          </Box>
        </Typography>
      )}
      {newTest.test_out.endsWith("\n") && (
        <Typography sx={{ fontSize: "13px", color: t.text }}>
          La salida esperada termina con un renglón vacío. RPL le saca el último salto de línea a lo que imprime el alumno, así que solo coincide si imprime uno de más.
        </Typography>
      )}

      {/* Table */}
      {ioTests.length > 0 ? (
        <Box sx={{ border: `1px solid ${t.border}`, borderRadius: "8px", overflow: "hidden" }}>
          <Box component="table" sx={{ width: "100%", borderCollapse: "collapse" }}>
            <Box component="thead">
              <Box component="tr">
                {["Nombre", "Entrada", "Salida esperada", ""].map((h, i) => (
                  <Box key={i} component="th" sx={{ ...headSx, width: i === 3 ? "72px" : undefined, textAlign: "left" }}>{h}</Box>
                ))}
              </Box>
            </Box>
            <Box component="tbody">
              {ioTests.map((test) => (
                <Box component="tr" key={test.id}>
                  <Box component="td" sx={cellSx}>{test.name}</Box>
                  <Box component="td" sx={{ ...cellSx, fontFamily: "var(--font-jetbrains-mono, monospace)", fontSize: "12px", whiteSpace: "pre-wrap", maxWidth: "200px" }}>{test.test_in}</Box>
                  <Box component="td" sx={{ ...cellSx, fontFamily: "var(--font-jetbrains-mono, monospace)", fontSize: "12px", whiteSpace: "pre-wrap", maxWidth: "200px" }}>{test.test_out}</Box>
                  <Box component="td" sx={{ ...cellSx, whiteSpace: "nowrap" }}>
                    <Box
                      component="button"
                      aria-label={`Editar ${test.name}`}
                      title="Editar"
                      onClick={() => setDraft({ id: test.id, name: test.name, test_in: test.test_in, test_out: test.test_out })}
                      sx={{ background: "none", border: "none", cursor: "pointer", color: t.textMuted, p: "4px" }}
                    >
                      <EditIcon sx={{ fontSize: 16 }} />
                    </Box>
                    <Box
                      component="button"
                      aria-label={`Eliminar ${test.name}`}
                      title="Eliminar"
                      onClick={() => onDelete(test)}
                      sx={{ background: "none", border: "none", cursor: "pointer", color: t.red, p: "4px" }}
                    >
                      <DeleteIcon sx={{ fontSize: 16 }} />
                    </Box>
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
      ) : (
        <Typography sx={{ fontSize: "13px", color: t.textMuted }}>
          No hay tests aún. Agregá el primero arriba.
        </Typography>
      )}
    </Box>
  );
}

const NOW_UNIT_TESTS = "Unit tests guardados. Ahora la actividad se corrige con Unit Tests.";
const EMPTY_UNIT_TESTS = "Los unit tests quedaron vacíos. Escribilos, o borralos con “Eliminar unit tests”.";

// ─── Main component ───────────────────────────────────────────────────────────

type Props = {
  courseId: number;
  activityId?: number; // undefined = create mode
};

/** What the save button saves, to know if there is something to save. */
type Saved = {
  name: string; form: Record<string, unknown>; files: Record<string, string>;
  permissions: Record<string, FileDisplayMode>; unitTestCode: string;
};

export default function ActivityEditor({ courseId, activityId: initialActivityId }: Props) {
  const router = useRouter();
  const push = useGuardedPush();
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;

  // After first save in create mode, we get a real ID
  const [activityId, setActivityId] = useState<number | undefined>(initialActivityId);
  const isCreateMode = activityId === undefined;

  const [loading, setLoading] = useState(!isCreateMode);
  const [loadError, setLoadError] = useState("");
  const [activeTab, setActiveTab] = useState<TabId>("Enunciado");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Editable name
  const [name, setName] = useState("");
  const [editingName, setEditingName] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Form fields
  const [form, setForm] = useState({
    description: "", language: "c_std11", points: 10, active: true,
    category_id: 0, compilation_flags: "",
  });
  const [showPreview, setShowPreview] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);

  // Category dialog
  const [newCategoryDialog, setNewCategoryDialog] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);

  // Files & permissions
  const [files, setFiles] = useState<Record<string, string>>({ [getMainFile("c_std11")]: "" });
  const [permissions, setPermissions] = useState<Record<string, FileDisplayMode>>({});

  // Tests
  // Which tests are on screen. The ones that grade are activity.is_io_tested: looking doesn't change it.
  const [testMode, setTestMode] = useState<"io" | "unit">("io");
  const [changingMode, setChangingMode] = useState(false);
  const [savingUnitTests, setSavingUnitTests] = useState(false);
  const [ioTests, setIoTests] = useState<IOTest[]>([]);
  const [unitTestCode, setUnitTestCode] = useState("");
  const [unitTestExists, setUnitTestExists] = useState(false);
  const [testDraft, setTestDraft] = useState<TestDraft>(EMPTY_DRAFT);
  const [question, setQuestion] = useState<Question | null>(null);
  const [activity, setActivity] = useState<Activity | null>(null);

  const current: Saved = { name, form, files, permissions, unitTestCode };
  const [saved, setSaved] = useState(current);
  useUnsavedChanges(!loading && !loadError
    && (JSON.stringify(current) !== JSON.stringify(saved) || hasChanges(testDraft, ioTests)));

  // Load categories always (needed for create too)
  useEffect(() => {
    activitiesService.getCategories(courseId)
      .then((all) => setCategories(all.sort(byName)))
      .catch(() => setError("No se pudieron cargar las categorías. Recargá la página."));
  }, [courseId]);

  const loadActivity = useCallback(async (id: number) => {
    setLoading(true);
    setLoadError("");
    try {
      const act = await activitiesService.get(courseId, id);
      setActivity(act);
      setName(act.name);
      const loadedForm = {
        description: act.description || "",
        language: toVersionedLanguage(act.language),
        points: act.points,
        active: act.active,
        category_id: act.category_id,
        compilation_flags: act.compilation_flags || "",
      };
      setForm(loadedForm);
      setTestMode(act.is_io_tested ? "io" : "unit");
      setIoTests(act.activity_io_tests || []);
      const loadedTests = act.activity_unit_tests_content || getTestCodeForLanguage(act.language);
      setUnitTestCode(loadedTests);
      setUnitTestExists(!!act.activity_unit_tests_content);

      const allFiles = await activitiesService.getStartingFiles(courseId, act.starting_rplfile_id);
      const { files_metadata: rawMeta, ...codeFiles } = allFiles;
      setFiles(codeFiles);

      const parsed: Record<string, { display: string }> = rawMeta ? JSON.parse(rawMeta) : {};
      const perms: Record<string, FileDisplayMode> = {};
      for (const fname of Object.keys(codeFiles)) {
        perms[fname] = (parsed[fname]?.display as FileDisplayMode) ?? FILE_DISPLAY_MODE.READ_WRITE;
      }
      setPermissions(perms);
      setSaved({ name: act.name, form: loadedForm, files: codeFiles, permissions: perms, unitTestCode: loadedTests });
    } catch (err: unknown) {
      // Without everything on screen, saving would erase what didn't load.
      setLoadError(apiErrorText(err, "No se pudo cargar la actividad"));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    if (initialActivityId !== undefined) loadActivity(initialActivityId);
  }, [initialActivityId, loadActivity]);

  useEffect(() => {
    if (editingName && nameInputRef.current) nameInputRef.current.focus();
  }, [editingName]);

  const renameFiles = (newName: (name: string) => string) => {
    const main = getMainFile(form.language);
    const names = renamedFiles(Object.keys(files).sort((a, b) => Number(b === main) - Number(a === main)), newName);
    setFiles(withNames(files, names));
    setPermissions(withNames(permissions, names));
    const clash = Object.keys(files).find((fname) => names[fname] !== newName(fname));
    if (clash) setNotice(`Ya había un archivo ${newName(clash)}, así que ${clash} pasó a llamarse ${names[clash]}`);
  };

  // A file added later with the name of a deleted one starts with the usual permission.
  const handleFiles = (next: Record<string, string>) => {
    setFiles(next);
    setPermissions((prev) => Object.fromEntries(Object.entries(prev).filter(([fname]) => fname in next)));
  };

  // Language change: rename files to match the new language, and swap the untouched test template
  const handleLanguageChange = (lang: string) => {
    const oldExt = getFileExtension(form.language);
    const newExt = getFileExtension(lang);
    setForm((p) => ({ ...p, language: lang }));
    renameFiles((fname) => {
      if (fname === getMainFile(form.language)) return getMainFile(lang);
      return fname.endsWith(oldExt) ? fname.slice(0, -oldExt.length) + newExt : fname;
    });
    setUnitTestCode((prev) => (prev === getTestCodeForLanguage(form.language) ? getTestCodeForLanguage(lang) : prev));
  };

  const saveUnitTests = async (id: number) => {
    // The first ones also make the activity use unit tests.
    const updated = unitTestExists
      ? await activityTestsService.updateUnitTests(courseId, id, unitTestCode)
      : await activityTestsService.createUnitTests(courseId, id, unitTestCode);
    setActivity(updated);
    setUnitTestExists(true);
    setSaved((prev) => ({ ...prev, unitTestCode }));
    return updated;
  };

  const handleSaveUnitTests = async () => {
    if (activityId === undefined || savingUnitTests) return;
    if (!unitTestCode.trim()) { setError(EMPTY_UNIT_TESTS); return; }
    setSavingUnitTests(true);
    try {
      const updated = await saveUnitTests(activityId);
      if (updated.is_io_tested) setNotice("Unit tests guardados. La actividad se sigue corrigiendo con Entrada/Salida.");
      else setNotice(activity?.is_io_tested ? NOW_UNIT_TESTS : "Unit tests guardados");
    } catch (err) {
      setError(apiErrorText(err, "Error al guardar unit tests"));
    } finally {
      setSavingUnitTests(false);
    }
  };

  const saveTestDraft = async (id: number) => {
    const { id: testId, ...test } = testDraft;
    if (testId === null) await activityTestsService.createIOTest(courseId, id, test);
    else await activityTestsService.editIOTest(courseId, id, testId, test);
    setTestDraft(EMPTY_DRAFT);
    const updated = await activitiesService.get(courseId, id);
    setIoTests(updated.activity_io_tests || []);
    // Adding one also makes the activity use these tests.
    if (activity && !activity.is_io_tested && updated.is_io_tested) setNotice("Ahora se corrige con Entrada/Salida");
    setActivity(updated);
    return updated;
  };

  const handleSaveTest = async () => {
    if (activityId === undefined || !testDraft.name.trim()) return;
    try { await saveTestDraft(activityId); }
    catch (err) { setError(apiErrorText(err, testDraft.id === null ? "Error al agregar test" : "Error al guardar el test")); }
  };

  const handleDeleteTest = async (id: number) => {
    if (activityId === undefined) return;
    try {
      await activityTestsService.deleteIOTest(courseId, activityId, id);
      setIoTests((prev) => prev.filter((test) => test.id !== id));
      if (id === testDraft.id) setTestDraft(EMPTY_DRAFT);
    } catch { setError("Error al eliminar test"); }
  };

  const handleGradeWith = async (mode: "io" | "unit") => {
    if (activityId === undefined) return;
    setChangingMode(true);
    try {
      setActivity(await activitiesService.edit(courseId, activityId, { is_io_tested: mode === "io" }));
      setNotice(`Ahora se corrige con ${mode === "io" ? "Entrada/Salida" : "Unit Tests"}`);
    } catch (err: unknown) {
      setError(apiErrorText(err, "Error al cambiar la corrección"));
    } finally {
      setChangingMode(false);
    }
  };

  const handleDeleteUnitTests = async () => {
    if (activityId === undefined) return;
    try {
      setActivity(await activityTestsService.deleteUnitTests(courseId, activityId));
      setUnitTestExists(false);
      const template = getTestCodeForLanguage(form.language);
      setUnitTestCode(template);
      setSaved((prev) => ({ ...prev, unitTestCode: template }));
      setTestMode("io");
      setNotice("Unit tests eliminados");
    } catch { setError("Error al eliminar los unit tests"); }
  };

  const handleSave = async (switchAccepted = false) => {
    if (saveState === "saving" || savingUnitTests) return;
    if (!name.trim()) { setError("El nombre de la actividad es requerido"); return; }
    if (!form.category_id) { setError("Seleccioná una categoría"); return; }
    const testToSave = hasChanges(testDraft, ioTests);
    if (testToSave && !testDraft.name.trim()) {
      setActiveTab("Tests y corrección");
      setTestMode("io");
      setError("Al test que estás escribiendo le falta el nombre. Ponéselo o vaciá sus campos.");
      return;
    }
    if (unitTestExists && !unitTestCode.trim()) { setError(EMPTY_UNIT_TESTS); return; }
    // Tests written but not saved yet count as a change; the untouched template doesn't.
    const newUnitTests = !unitTestExists && !!unitTestCode.trim() && unitTestCode !== getTestCodeForLanguage(form.language);
    // The first unit tests become the ones that grade. They may have been written in another tab, or by mistake.
    if (!isCreateMode && newUnitTests && activity?.is_io_tested && (ioTests.length > 0 || testToSave) && !switchAccepted) {
      setQuestion({
        title: "¿Corregir con los unit tests nuevos?",
        text: "Escribiste unit tests. Si los guardás, la actividad deja de corregirse con los tests de entrada/salida, que quedan guardados. Para no usarlos, cancelá y elegí “Usar plantilla” en Unit Tests antes de guardar.",
        action: "Guardar y usarlos", onConfirm: () => handleSave(true),
      });
      return;
    }
    setSaveState("saving");

    try {
      const metadata: Record<string, { display: string }> = {};
      for (const fname of Object.keys(files)) {
        if (permissions[fname]) metadata[fname] = { display: permissions[fname] };
      }
      const filesToSave = { ...files };
      if (Object.keys(metadata).length > 0) {
        (filesToSave as Record<string, string>).files_metadata = JSON.stringify(metadata);
      }

      if (isCreateMode) {
        // Create new activity, then transition to edit mode
        const created = await activitiesService.create(
          courseId,
          {
            name: name.trim(),
            description: form.description.trim() || undefined,
            language: form.language,
            points: form.points,
            active: form.active,
            category_id: form.category_id,
            compilation_flags: form.compilation_flags.trim() || undefined,
          },
          filesToSave,
        );
        setSaved(current);
        setActivityId(created.id);
        setActivity(created);
        // Update URL without full reload so tabs unlock
        router.replace(`/courses/${courseId}/activities/${created.id}/edit`);
      } else {
        // First, because the unit tests may be new, and then they are the ones that grade.
        const withNewTest = testToSave ? await saveTestDraft(activityId) : null;
        if (unitTestExists || newUnitTests) {
          const updated = await saveUnitTests(activityId);
          if (!updated.is_io_tested && (activity?.is_io_tested || withNewTest?.is_io_tested)) setNotice(NOW_UNIT_TESTS);
        }
        setActivity(await activitiesService.edit(courseId, activityId, {
          name: name.trim(),
          description: form.description,
          language: form.language,
          points: form.points,
          active: form.active,
          category_id: form.category_id,
          compilation_flags: form.compilation_flags,
        }, filesToSave));
        setSaved(current);
      }

      setSaveState("saved");
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => setSaveState("idle"), 2000);
    } catch (err: unknown) {
      setError(apiErrorText(err, "Error al guardar"));
      setSaveState("idle");
    }
  };

  const handleCreateCategory = async () => {
    if (!newCatName.trim()) return;
    setCreatingCat(true);
    try {
      const created = await activitiesService.createCategory(courseId, {
        name: newCatName.trim(),
        description: newCatDesc.trim() || undefined,
      });
      setCategories((prev) => [...prev, created].sort(byName));
      setForm((p) => ({ ...p, category_id: created.id }));
      setNewCategoryDialog(false);
      setNewCatName("");
      setNewCatDesc("");
    } catch (err: unknown) {
      setError(apiErrorText(err, "Error al crear categoría"));
    } finally {
      setCreatingCat(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <Box sx={{ position: "fixed", top: "54px", left: 0, right: 0, bottom: 0, display: "flex", alignItems: "center", justifyContent: "center", background: t.bg }}>
        <CircularProgress sx={{ color: t.blue }} />
      </Box>
    );
  }

  if (loadError) {
    return (
      <Box sx={{ position: "fixed", top: "54px", left: 0, right: 0, bottom: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", px: "20px", textAlign: "center", background: t.bg }}>
        <Typography role="alert" sx={{ fontSize: "15px", color: t.text }}>{loadError}</Typography>
        <Box sx={{ display: "flex", gap: "10px" }}>
          <Button onClick={() => router.push(`/courses/${courseId}/activities`)}>Volver a actividades</Button>
          <Button variant="contained" onClick={() => activityId !== undefined && loadActivity(activityId)}>Reintentar</Button>
        </Box>
      </Box>
    );
  }

  const gradingNote = activity && [
    `Se corrige con ${activity.is_io_tested ? "Entrada/Salida" : "Unit Tests"}.`,
    activity.is_io_tested && ioTests.length === 0 && "No hay tests: se aprueba toda entrega que compile y termine sin errores.",
    !activity.is_io_tested && !unitTestExists && "No hay tests: ninguna entrega se aprueba.",
  ].filter(Boolean).join(" ");
  // Unit tests need to exist first. With no input/output tests, the note says what happens.
  const canGradeWithShown = activity && (testMode === "io" ? !activity.is_io_tested : activity.is_io_tested && unitTestExists);

  const FILE_MODES: { value: FileDisplayMode; label: string; desc: string }[] = [
    { value: FILE_DISPLAY_MODE.READ_WRITE, label: "Editable", desc: "El alumno puede ver y editar" },
    { value: FILE_DISPLAY_MODE.READ, label: "Solo lectura", desc: "El alumno puede ver pero no editar" },
    { value: FILE_DISPLAY_MODE.WRITE_CANT_DELETE, label: "Editable (fijo)", desc: "El alumno puede editar, no borrar" },
    { value: FILE_DISPLAY_MODE.HIDDEN, label: "Oculto", desc: "El alumno no puede ver este archivo" },
  ];

  const inputSx = {
    fontSize: "13px", color: t.text, background: t.surface2,
    border: `1px solid ${t.border}`, borderRadius: "7px",
    padding: "5px 10px", outline: "none", fontFamily: "inherit",
    "&:focus": { borderColor: t.blue }, boxSizing: "border-box" as const,
  };
  const labelSx = {
    fontSize: "10px", fontWeight: 700, color: t.textMuted,
    textTransform: "uppercase" as const, letterSpacing: "0.5px", mb: "4px",
  };

  return (
    <Box sx={{
      position: "fixed", top: "54px", left: 0, right: 0, bottom: 0,
      zIndex: 150, background: t.bg,
      display: "flex", flexDirection: "column", overflow: "hidden",
    }}>
      {/* Editor TopBar */}
      <Box sx={{
        minHeight: "50px", display: "flex", alignItems: "center", flexWrap: { xs: "wrap", md: "nowrap" }, py: { xs: "8px", md: 0 },
        borderBottom: `1px solid ${t.border}`, background: t.surface,
        px: "16px", gap: "12px", flexShrink: 0,
      }}>
        <Box
          component="button"
          onClick={() => push(`/courses/${courseId}/activities`)}
          sx={{
            display: "flex", alignItems: "center", gap: "6px",
            background: "none", border: "none", cursor: "pointer",
            color: t.textMuted, fontSize: "13px", fontWeight: 500, fontFamily: "inherit",
            borderRadius: "6px", padding: "4px 8px",
            "&:hover": { background: t.surface2, color: t.text },
          }}
        >
          <ArrowBackIcon sx={{ fontSize: 15 }} />
          Actividades
        </Box>

        <Box sx={{ width: "1px", height: "18px", background: t.border }} />

        {/* Editable name */}
        {editingName ? (
          <Box
            component="input"
            ref={nameInputRef}
            value={name}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
            onBlur={() => setEditingName(false)}
            onKeyDown={(e: React.KeyboardEvent) => { if (e.key === "Enter") setEditingName(false); }}
            placeholder="Nombre de la actividad"
            aria-label="Nombre de la actividad"
            sx={{
              fontSize: "14px", fontWeight: 700, color: t.text, fontFamily: "inherit",
              background: t.surface2, border: `1.5px solid ${t.blue}`,
              borderRadius: "6px", padding: "3px 8px", outline: "none", minWidth: "200px",
            }}
          />
        ) : (
          <Box
            onClick={() => setEditingName(true)}
            sx={{
              fontSize: "14px", fontWeight: 700,
              color: name ? t.text : t.textSoft,
              cursor: "text", borderRadius: "6px", padding: "3px 8px",
              border: "1.5px solid transparent",
              "&:hover": { border: `1.5px solid ${t.border}`, background: t.surface2 },
            }}
          >
            {name || "Nueva actividad"}
          </Box>
        )}

        <LangBadge lang={form.language} />

        {isCreateMode && (
          <Box sx={{ fontSize: "11px", fontWeight: 600, color: t.amber, background: t.amberBg, borderRadius: "5px", padding: "2px 8px" }}>
            Borrador
          </Box>
        )}

        <Box sx={{ flexGrow: 1 }} />

        <Box
          component="button"
          onClick={() => handleSave()}
          disabled={saveState === "saving"}
          sx={{
            display: "flex", alignItems: "center", gap: "6px",
            background: saveState === "saved" ? t.greenBg : t.blue,
            color: saveState === "saved" ? t.green : "#fff",
            border: "none", borderRadius: "8px",
            padding: "7px 16px", fontSize: "13px", fontWeight: 700, fontFamily: "inherit",
            cursor: saveState === "saving" ? "default" : "pointer",
            opacity: saveState === "saving" ? 0.7 : 1,
            transition: "background 0.15s, color 0.15s",
          }}
        >
          {saveState === "saved"
            ? <><CheckIcon sx={{ fontSize: 14 }} /> Guardado</>
            : saveState === "saving" ? "Guardando…"
            : isCreateMode ? "Crear actividad" : "Guardar cambios"}
        </Box>
      </Box>

      {/* Tab bar */}
      <TabBar
        active={activeTab}
        onChange={setActiveTab}
        disabledTabs={isCreateMode ? ["Tests y corrección"] : undefined}
        t={t}
      />

      {/* Tab content */}
      <Box sx={{ flexGrow: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>

        {/* ── Enunciado ── */}
        {activeTab === "Enunciado" && (
          <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
            {/* Metadata row */}
            <Box sx={{
              display: "flex", alignItems: "flex-end", gap: "10px", flexWrap: "wrap",
              px: "20px", py: "12px", borderBottom: `1px solid ${t.border}`, flexShrink: 0,
            }}>
              {/* Category */}
              <Box>
                <Box component="label" htmlFor="activity-category" sx={{ ...labelSx, display: "block" }}>Categoría</Box>
                <Select
                  id="activity-category"
                  value={form.category_id}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                    if (e.target.value === "__create__") setNewCategoryDialog(true);
                    else setForm((p) => ({ ...p, category_id: Number(e.target.value) }));
                  }}
                  sx={{ ...inputSx, cursor: "pointer", padding: "5px 10px" }}
                >
                  <option value={0}>Sin categoría</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  <option value="__create__">+ Nueva categoría…</option>
                </Select>
              </Box>

              {/* Language */}
              <Box>
                <Box component="label" htmlFor="activity-language" sx={{ ...labelSx, display: "block" }}>Lenguaje</Box>
                <Select
                  id="activity-language"
                  value={form.language}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => handleLanguageChange(e.target.value)}
                  sx={{ ...inputSx, cursor: "pointer", padding: "5px 10px" }}
                >
                  {/* Old activities can have one that RPL no longer runs. */}
                  {!isKnownLanguage(form.language) && <option value={form.language}>{form.language} (sin soporte)</option>}
                  {languageOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
              </Box>

              {/* Points */}
              <Box>
                <Box component="label" htmlFor="activity-points" sx={{ ...labelSx, display: "block" }}>Puntos</Box>
                <Box
                  component="input"
                  id="activity-points"
                  type="number"
                  value={form.points}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm((p) => ({ ...p, points: Number(e.target.value) }))}
                  min={0}
                  sx={{ ...inputSx, width: "80px" }}
                />
              </Box>

              {/* Compilation flags */}
              <Box sx={{ flexGrow: 1 }}>
                <Box sx={labelSx}>Flags de compilación</Box>
                <Box
                  component="input"
                  value={form.compilation_flags}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm((p) => ({ ...p, compilation_flags: e.target.value }))}
                  placeholder={isCreateMode ? "Las habituales del lenguaje" : "Ninguno"}
                  aria-label="Flags de compilación"
                  sx={{ ...inputSx, width: "100%", fontFamily: "var(--font-jetbrains-mono, monospace)" }}
                />
              </Box>

              {/* Active toggle */}
              <Box>
                <Box sx={labelSx}>Estado</Box>
                <Box
                  component="button"
                  onClick={() => setForm((p) => ({ ...p, active: !p.active }))}
                  sx={{
                    background: form.active ? t.greenBg : t.surface2,
                    color: form.active ? t.green : t.textMuted,
                    border: "none", borderRadius: "7px",
                    padding: "5px 12px", fontSize: "12px", fontWeight: 700, fontFamily: "inherit",
                    cursor: "pointer", transition: "background 0.12s, color 0.12s",
                  }}
                >
                  {form.active ? "Activo" : "Inactivo"}
                </Box>
              </Box>

              <Box sx={{ ml: "auto" }}>
                <Box
                  component="button"
                  onClick={() => setShowPreview((p) => !p)}
                  sx={{
                    background: "none", border: `1px solid ${t.border}`, borderRadius: "7px",
                    padding: "5px 12px", fontSize: "12px", fontWeight: 600, fontFamily: "inherit",
                    color: t.textMuted, cursor: "pointer",
                    "&:hover": { background: t.surface2 },
                  }}
                >
                  {showPreview ? "Ocultar preview" : "Mostrar preview"}
                </Box>
              </Box>
            </Box>

            {/* Markdown editor + preview */}
            <Box sx={{ flexGrow: 1, display: "grid", gridTemplateColumns: showPreview ? "1fr 1fr" : "1fr", overflow: "hidden" }}>
              <Box
                component="textarea"
                value={form.description}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Enunciado del problema en Markdown…"
                aria-label="Enunciado"
                sx={{
                  width: "100%", height: "100%", padding: "20px",
                  fontSize: "14px", fontFamily: "var(--font-jetbrains-mono, monospace)",
                  color: t.text, background: t.surface,
                  border: "none", borderRight: showPreview ? `1px solid ${t.border}` : "none",
                  outline: "none", resize: "none", boxSizing: "border-box", lineHeight: 1.6,
                  "&::placeholder": { color: t.textSoft },
                }}
              />
              {showPreview && (
                <Box sx={{ overflow: "auto", padding: "20px", background: t.surface }}>
                  {form.description ? (
                    <Box sx={{
                      fontSize: "14px", lineHeight: 1.7, color: t.text,
                      "& h1,& h2,& h3": { color: t.text, fontWeight: 700, mt: "1.2em", mb: "0.4em" },
                      "& code": { fontFamily: "var(--font-jetbrains-mono, monospace)", background: t.surface2, borderRadius: "4px", padding: "1px 5px", fontSize: "13px" },
                      "& pre": { background: t.surface2, borderRadius: "8px", padding: "12px 16px", overflow: "auto" },
                      "& pre code": { background: "none", padding: 0 },
                      "& blockquote": { borderLeft: `3px solid ${t.border}`, pl: "12px", color: t.textMuted },
                      ...markdownSx(t),
                    }}>
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{form.description}</ReactMarkdown>
                    </Box>
                  ) : (
                    <Typography sx={{ fontSize: "13px", color: t.textSoft }}>Vista previa…</Typography>
                  )}
                </Box>
              )}
            </Box>
          </Box>
        )}

        {/* ── Código inicial ── */}
        {activeTab === "Código inicial" && (
          <Box sx={{ display: "flex", height: "100%", overflow: "hidden", position: "relative" }}>
            <Box sx={{ flexGrow: 1, overflow: "hidden" }}>
              <MultipleTabsEditor files={files} language={form.language} onChange={handleFiles} height="100%"
                onRename={(from, to) => setPermissions(withNames(permissions, { [from]: to }))} />
            </Box>

            {!isCreateMode && (
              <>
                <Box sx={{
                  width: "220px",
                  borderLeft: `1px solid ${t.border}`,
                  background: t.surface,
                  display: "flex", flexDirection: "column", flexShrink: 0,
                  overflowY: "auto",
                }}>
                  <Box sx={{ padding: "14px 16px", borderBottom: `1px solid ${t.border}` }}>
                      <Typography sx={{ fontSize: "12px", fontWeight: 700, color: t.text }}>Permisos de archivos</Typography>
                      <Typography sx={{ fontSize: "11px", color: t.textMuted, mt: "2px" }}>Qué puede ver/editar el alumno</Typography>
                    </Box>
                    {Object.keys(files).map((fname) => (
                      <Box key={fname} sx={{ padding: "12px 16px", borderBottom: `1px solid ${t.border}` }}>
                        <Typography sx={{ fontSize: "12px", fontWeight: 600, color: t.text, fontFamily: "var(--font-jetbrains-mono, monospace)", mb: "8px" }}>
                          {fname}
                        </Typography>
                        <Box sx={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          {FILE_MODES.map(({ value: mode, label, desc }) => {
                            const active = (permissions[fname] ?? FILE_DISPLAY_MODE.READ_WRITE) === mode;
                            return (
                              <Box
                                key={mode}
                                component="label"
                                sx={{ display: "flex", alignItems: "flex-start", gap: "8px", cursor: "pointer" }}
                              >
                                <Box
                                  component="input"
                                  type="radio"
                                  name={`perm-${fname}`}
                                  checked={active}
                                  onChange={() => setPermissions((p) => ({ ...p, [fname]: mode }))}
                                  sx={{ accentColor: t.blue, mt: "2px" }}
                                />
                                <Box>
                                  <Typography sx={{ fontSize: "12px", color: active ? t.text : t.textMuted, fontWeight: active ? 600 : 400 }}>
                                    {label}
                                  </Typography>
                                  <Typography sx={{ fontSize: "11px", color: t.textMuted }}>
                                    {desc}
                                  </Typography>
                                </Box>
                              </Box>
                            );
                          })}
                        </Box>
                      </Box>
                    ))}
                </Box>
              </>
            )}
          </Box>
        )}

        {/* ── Tests y corrección ── */}
        {activeTab === "Tests y corrección" && !isCreateMode && activity && (
          <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap", px: "20px", py: "14px", borderBottom: `1px solid ${t.border}`, flexShrink: 0 }}>
              <PillToggle
                options={[{ label: "Entrada/Salida", value: "io" }, { label: "Unit Tests", value: "unit" }]}
                value={testMode}
                onChange={setTestMode}
                t={t}
              />
              <Typography sx={{ fontSize: "12px", color: t.textMuted }}>
                {testMode === "io"
                  ? "Casos de prueba con stdin/stdout"
                  : "Suite de pruebas ejecutada junto al código del alumno"}
              </Typography>
              <Box sx={{ ml: "auto", display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <Typography sx={{ fontSize: "13px", color: t.text }}>{gradingNote}</Typography>
                {canGradeWithShown && (
                  <Button size="small" variant="outlined" disabled={changingMode} onClick={() => handleGradeWith(testMode)}>
                    Corregir con {testMode === "io" ? "Entrada/Salida" : "Unit Tests"}
                  </Button>
                )}
              </Box>
            </Box>

            <Box sx={{ flexGrow: 1, overflow: "auto", padding: "20px" }}>
              {testMode === "io" ? (
                <IOTestsPanel
                  ioTests={ioTests}
                  draft={testDraft}
                  setDraft={setTestDraft}
                  onSave={handleSaveTest}
                  onDelete={(test) => setQuestion({
                    title: `¿Eliminar el test ${test.name}?`,
                    text: ioTests.length === 1 && activity.is_io_tested
                      ? "Es el único. Sin tests, se aprueba toda entrega que compile y termine sin errores."
                      : "No se puede recuperar.",
                    action: "Eliminar", danger: true, onConfirm: () => handleDeleteTest(test.id),
                  })}
                  t={t}
                />
              ) : (
                <Box sx={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {form.language.startsWith("rust") && !("lib.rs" in files) && (
                    <Box sx={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", background: t.amberBg, borderRadius: "8px", padding: "10px 14px" }}>
                      <Typography sx={{ fontSize: "13px", color: t.text, flex: 1, minWidth: "240px" }}>
                        Los unit tests de Rust prueban el código de <b>lib.rs</b>, y esta actividad no tiene ese archivo. Sin él, ninguna entrega va a compilar.
                      </Typography>
                      {"main.rs" in files && (
                        <Button size="small" onClick={() => renameFiles((fname) => (fname === "main.rs" ? "lib.rs" : fname))}>
                          Renombrar main.rs a lib.rs
                        </Button>
                      )}
                    </Box>
                  )}
                  <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                    <Box
                      component="button"
                      onClick={() => setUnitTestCode(getTestCodeForLanguage(form.language))}
                      sx={{
                        background: "none", border: `1px solid ${t.border}`, borderRadius: "7px",
                        padding: "5px 12px", fontSize: "12px", fontWeight: 600, fontFamily: "inherit",
                        color: t.textMuted, cursor: "pointer",
                        "&:hover": { background: t.surface2 },
                      }}
                    >
                      Usar plantilla
                    </Box>
                  </Box>
                  <Box sx={{ borderRadius: "8px", overflow: "hidden", border: `1px solid ${t.border}` }}>
                    <MonacoEditor
                      value={unitTestCode}
                      language={getMonacoLanguage(form.language)}
                      onChange={(v) => setUnitTestCode(v || "")}
                      height="420px"
                    />
                  </Box>
                  <Box sx={{ display: "flex", gap: "10px" }}>
                    <Box
                      component="button"
                      onClick={handleSaveUnitTests}
                      disabled={savingUnitTests || saveState === "saving"}
                      sx={{
                        background: t.blue, color: "#fff", border: "none", borderRadius: "7px",
                        padding: "7px 16px", fontSize: "13px", fontWeight: 700, fontFamily: "inherit",
                        cursor: "pointer", "&:disabled": { opacity: 0.5, cursor: "default" },
                      }}
                    >
                      Guardar unit tests
                    </Box>
                    {unitTestExists && (
                      <Box
                        component="button"
                        onClick={() => setQuestion({
                          title: "¿Eliminar los unit tests?",
                          text: ioTests.length > 0
                            ? "Se borran del todo. La actividad pasa a corregirse con los tests de entrada/salida."
                            : "Se borran del todo y la actividad queda sin tests: se aprueba toda entrega que compile y termine sin errores.",
                          action: "Eliminar", danger: true, onConfirm: handleDeleteUnitTests,
                        })}
                        sx={{
                          background: "none", color: t.redText, border: `1px solid ${t.border}`, borderRadius: "7px",
                          padding: "7px 16px", fontSize: "13px", fontWeight: 600, fontFamily: "inherit", cursor: "pointer",
                        }}
                      >
                        Eliminar unit tests
                      </Box>
                    )}
                  </Box>
                </Box>
              )}
            </Box>
          </Box>
        )}
      </Box>

      {/* New category dialog */}
      <Dialog open={newCategoryDialog} onClose={() => setNewCategoryDialog(false)} maxWidth="xs" fullWidth aria-labelledby="new-category-title">
        <DialogTitle id="new-category-title" sx={{ fontSize: "16px", fontWeight: 700 }}>Nueva categoría</DialogTitle>
        <DialogContent>
          <Box sx={{ display: "flex", flexDirection: "column", gap: "12px", pt: "4px" }}>
            {[
              { id: "new-category-name", label: "Nombre", val: newCatName, set: setNewCatName, auto: true },
              { id: "new-category-description", label: "Descripción (opcional)", val: newCatDesc, set: setNewCatDesc, auto: false },
            ].map(({ id, label, val, set, auto }) => (
              <Box key={id}>
                <Box component="label" htmlFor={id} sx={{ display: "block", fontSize: "11px", fontWeight: 700, color: "text.secondary", textTransform: "uppercase", letterSpacing: "0.5px", mb: "4px" }}>{label}</Box>
                <Box
                  component="input"
                  id={id}
                  autoFocus={auto}
                  value={val}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value)}
                  onKeyDown={auto ? (e: React.KeyboardEvent) => { if (e.key === "Enter") handleCreateCategory(); } : undefined}
                  sx={{ width: "100%", padding: "8px 10px", fontSize: "14px", borderRadius: "7px", border: "1px solid", borderColor: "divider", outline: "none", boxSizing: "border-box" }}
                />
              </Box>
            ))}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: "20px", pb: "16px", gap: "8px" }}>
          <Box component="button" onClick={() => setNewCategoryDialog(false)} sx={{ background: "none", border: "1px solid", borderColor: "divider", borderRadius: "7px", padding: "7px 14px", fontSize: "13px", fontFamily: "inherit", cursor: "pointer" }}>
            Cancelar
          </Box>
          <Box
            component="button"
            onClick={handleCreateCategory}
            disabled={!newCatName.trim() || creatingCat}
            sx={{ bgcolor: "primary.main", color: "#fff", border: "none", borderRadius: "7px", padding: "7px 16px", fontSize: "13px", fontWeight: 700, fontFamily: "inherit", cursor: (!newCatName.trim() || creatingCat) ? "default" : "pointer", opacity: (!newCatName.trim() || creatingCat) ? 0.6 : 1 }}
          >
            {creatingCat ? "Creando…" : "Crear"}
          </Box>
        </DialogActions>
      </Dialog>

      <ConfirmDialog question={question} onClose={() => setQuestion(null)} />

      <CustomSnackbar open={!!notice} message={notice} severity="success" onClose={() => setNotice("")} />
      <CustomSnackbar open={!!error} message={error} severity="error" onClose={() => setError("")} />
    </Box>
  );
}
