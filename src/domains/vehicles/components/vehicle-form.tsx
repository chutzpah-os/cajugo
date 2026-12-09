"use client";

import { ProvenanceSection } from "./provenance-section";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { brl, centsToReais, reaisToCents } from "@/platform/br/money";
import { Chip } from "@/ui/chip";
import { MoneyField } from "@/ui/number-field";
import { SelectField } from "@/ui/select-field";
import { TextAreaField } from "@/ui/textarea-field";
import { TextField } from "@/ui/text-field";
import { Toggle } from "@/ui/toggle";
import { YesNo } from "@/ui/yes-no";
import { fipeAction, saveDraftAction } from "../actions";
import {
  BODIES,
  CONDITIONS,
  DOORS,
  FEATURES,
  FUELS,
  HISTORY_KEYS,
  MAX_DESCRIPTION,
  TRANSMISSIONS,
} from "../lists";
import { priceVsFipe } from "../price";
import type { VehicleFormView } from "../service";
import { BUS_BODIES, catalogBrands, catalogModels } from "../catalog-brands";
import {
  FIELD_LABELS,
  hasFipe,
  MACHINE_CATEGORIES,
  STARTERS,
  TRACTIONS,
  TYPE_SPECS,
  type SpecField,
} from "../type-specs";
import {
  VEHICLE_TYPES,
  type VehicleTypeSlug,
} from "@/domains/showcase/vehicle-types";

/**
 * Marcas mais procuradas no Brasil, na ordem do dono do produto (2026-11-24), no topo
 * da lista da FIPE (012):
 * o nome da FIPE contém a chave (ex.: "GM - Chevrolet", "VW - VolksWagen").
 */
const POPULAR_BRANDS = [
  "fiat",
  "volkswagen",
  "chevrolet",
  "toyota",
  "hyundai",
  "renault",
  "honda",
  "nissan",
  "jeep",
  "chery",
  "ford",
  "peugeot",
  "citro",
  "bmw",
  "mercedes",
  "audi",
  "volvo",
  "kia",
  "byd",
  "gwm",
  "gurgel",
];

export function popularBrands(
  list: (readonly [string, string])[],
): (readonly [string, string])[] {
  const norm = (t: string) =>
    t
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  return POPULAR_BRANDS.flatMap((key) => {
    const hit = list.find(([, name]) =>
      norm(name)
        .split(/[^a-z0-9]+/)
        .some((w) => w === key || (key.length > 4 && w.startsWith(key))),
    );
    return hit ? [hit] : [];
  });
}

/** Listas da FIPE pela action; erro vira o aviso do formulário (VEH-NFR-004). */
async function loadFipe<T>(
  input: Parameters<typeof fipeAction>[0],
): Promise<{ items?: T; error?: string }> {
  const r = await fipeAction(input);
  return r.ok
    ? { items: r.items as T }
    : {
        error:
          r.message ?? "Lista indisponível agora. Tente de novo em instantes.",
      };
}

/** Espera depois da última alteração antes de salvar sozinho (VEH-FR-003). */
const AUTOSAVE_MS = 1000;

type Option = readonly [string, string];
const entries = (t: Record<string, string>): Option[] => Object.entries(t);

type Family = { family: string; versions: { id: string; name: string }[] };

const OTHER = "__outro";
/** Sim/Não de Condições e do Histórico do veículo (TIP-FR-017). */
const isHistory = (key: string) =>
  (HISTORY_KEYS as readonly string[]).includes(key);
const CONDITION_ITEMS = entries(CONDITIONS).filter(([k]) => !isHistory(k));
const HISTORY_ITEMS = entries(CONDITIONS).filter(([k]) => isHistory(k));
const TYPE_OPTIONS: Option[] = VEHICLE_TYPES.map((t) => [t.slug, t.label]);
const ALL_SPEC_FIELDS = Object.keys(FIELD_LABELS) as SpecField[];
/** Saem na troca de tipo (TIP-FR-003); o servidor limpa o mesmo. */
const IDENTIFICATION = [
  "make",
  "model",
  "fipeBrandId",
  "fipeModelId",
  "fipeYearId",
] as const;

/**
 * Escolha da lista CajuGo com "Outra" escrita (TIP-FR-005, TIP-FR-019); lista vazia
 * vira só o campo escrito.
 */
function ListOrOther({
  id,
  label,
  list,
  value,
  onChange,
  error,
  disabled,
}: {
  id: string;
  label: string;
  list: readonly string[];
  value: string;
  onChange: (value: string | null) => void;
  error?: string;
  disabled?: boolean;
}) {
  const [other, setOther] = useState(!!value && !list.includes(value));
  if (!list.length)
    return (
      <TextField
        id={id}
        label={label}
        maxLength={40}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value || null)}
        error={error}
      />
    );
  return (
    <div className="flex flex-col gap-3">
      <SelectField
        id={`${id}-list`}
        label={label}
        placeholder="Escolha"
        disabled={disabled}
        options={[...list.map((x) => [x, x] as const), [OTHER, "Outra"]]}
        value={other ? OTHER : value}
        onChange={(e) => {
          const next = e.target.value;
          setOther(next === OTHER);
          onChange(next && next !== OTHER ? next : null);
        }}
        error={other ? undefined : error}
      />
      {other && (
        <TextField
          id={id}
          label={`Qual? (${label.toLowerCase()})`}
          maxLength={40}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value || null)}
          error={error}
        />
      )}
    </div>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="-mx-4 flex scroll-mt-4 flex-col gap-4 border-y border-line bg-surface px-4 py-5 lg:mx-0 lg:rounded-card lg:border"
    >
      <h2 id={`${id}-title`} className="text-lg font-extrabold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * Formulário do veículo [2a] (VEH-FR-003…008): salva sozinho o que mudou, 1 s depois
 * da última alteração ("Rascunho salvo"); o 1º salvamento cria o veículo e troca o
 * endereço para o de edição, sem recarregar. Fotos (`top`) e Publicar (`bottom`)
 * recebem o contexto do formulário.
 */
export type FormContext = {
  view: VehicleFormView | null;
  saving: boolean;
  errors: Record<string, string>;
  /** Cria o rascunho se ainda não existe (ex.: 1ª foto) e devolve o id. */
  ensureVehicleId: () => Promise<string | null>;
  currentVehicleId: () => string | null;
  /** Salva já o que estiver pendente (ex.: antes de publicar). */
  flush: () => Promise<boolean>;
  showErrors: (errors: Record<string, string>) => void;
  replaceView: (view: VehicleFormView) => void;
};

const Ctx = createContext<FormContext | null>(null);

/** Contexto do formulário para Fotos e Publicar (dentro de `VehicleForm`). */
export function useVehicleForm(): FormContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useVehicleForm fora de VehicleForm");
  return ctx;
}

export function VehicleForm({
  initial,
  defaults,
  top,
  bottom,
}: {
  initial: VehicleFormView | null;
  /** Divulgação e WhatsApp da loja, para mostrar em veículo novo (VEH-FR-008). */
  defaults?: { shareOnCajugo: boolean; contactWhatsapp: string };
  top?: ReactNode;
  bottom?: ReactNode;
}) {
  const [view, setView] = useState<VehicleFormView | null>(initial);
  const [values, setValues] = useState<Record<string, unknown>>(() => ({
    ...(initial ?? defaults ?? {}),
    ...(initial?.spec ?? {}),
    type: initial?.type ?? "carro",
    priceText: initial?.priceCents ? centsToReais(initial.priceCents) : "",
  }));
  const pending = useRef<Record<string, unknown>>({});
  const chain = useRef<Promise<boolean>>(Promise.resolve(true));
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    initial ? "saved" : "idle",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const vehicleId = useRef(initial?.vehicleId);

  const [brandList, setBrandList] = useState<Option[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [yearList, setYearList] = useState<Option[]>([]);
  const [family, setFamily] = useState(initial?.model ?? "");
  const [fipeError, setFipeError] = useState<string>();

  const save = async (create: boolean): Promise<boolean> => {
    clearTimeout(timer.current);
    const changes = pending.current;
    if (!Object.keys(changes).length && !(create && !vehicleId.current))
      return true;
    pending.current = {};
    setStatus("saving");
    const result = await saveDraftAction({
      vehicleId: vehicleId.current,
      ...changes,
    });
    if (!result.ok) {
      setStatus("error");
      setErrors((e) => ({ ...e, ...result.errors }));
      setMessage(result.message);
      // Um campo inválido não descarta os outros: o resto volta para a fila.
      const bad = Object.keys(result.errors);
      const rest = Object.fromEntries(
        Object.entries(changes).filter(
          ([k]) => !bad.some((b) => b === k || b.startsWith(`${k}.`)),
        ),
      );
      pending.current = { ...rest, ...pending.current };
      const dropped = Object.keys(rest).length < Object.keys(changes).length;
      if (dropped && Object.keys(rest).length) {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => void flush(), AUTOSAVE_MS);
      }
      return false;
    }
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(changes)) delete next[k];
      return next;
    });
    setMessage(undefined);
    setView(result.view);
    setStatus(Object.keys(pending.current).length ? "saving" : "saved");
    if (!vehicleId.current) {
      vehicleId.current = result.view.vehicleId;
      window.history.replaceState(
        null,
        "",
        `/painel/veiculos/${result.view.vehicleId}/editar`,
      );
    }
    return true;
  };

  /** Um salvamento por vez: o 2º já sabe o id criado pelo 1º. */
  const flush = (create = false): Promise<boolean> => {
    chain.current = chain.current.then(() => save(create));
    return chain.current;
  };

  const ctx: FormContext = {
    view,
    saving: status === "saving",
    errors,
    ensureVehicleId: async () =>
      vehicleId.current ??
      ((await flush(true)) ? (vehicleId.current ?? null) : null),
    currentVehicleId: () => vehicleId.current ?? null,
    flush: () => flush(),
    showErrors: (next) => setErrors((e) => ({ ...e, ...next })),
    replaceView: setView,
  };

  const change = (
    patch: Record<string, unknown>,
    save: Record<string, unknown> = patch,
  ) => {
    setValues((v) => ({ ...v, ...patch }));
    pending.current = { ...pending.current, ...save };
    if (Object.keys(save).length) setStatus("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, AUTOSAVE_MS);
  };

  // Salva o que faltou ao sair da página.
  // Só ao desmontar; `flush` usa apenas refs, então a 1ª versão serve.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => void flush(), []);

  // Alteração ainda não salva: o navegador pergunta antes de sair (PRD [2a]).
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (Object.keys(pending.current).length) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const brandId = values.fipeBrandId as string | null | undefined;
  const modelId = values.fipeModelId as string | null | undefined;
  const type = values.type as VehicleTypeSlug;
  const spec = TYPE_SPECS[type];
  const fipe = hasFipe(type);
  const carLike = spec.brandSource === "fipe:cars";
  const has = (f: SpecField) => spec.fields.includes(f);

  useEffect(() => {
    let alive = true;
    if (!hasFipe(type)) return;
    loadFipe<{ id: string; name: string }[]>({ list: "brands", type }).then(
      (r) => {
        if (!alive) return;
        setFipeError(r.error);
        if (r.items) setBrandList(r.items.map((x) => [x.id, x.name]));
      },
    );
    return () => {
      alive = false;
    };
  }, [type]);

  /**
   * Troca de tipo no rascunho (TIP-FR-003): limpa a identificação e a ficha que não é
   * do tipo novo, aqui e no servidor; o que estava na fila desses campos sai.
   */
  const changeType = (next: VehicleTypeSlug) => {
    const keep = new Set<string>(TYPE_SPECS[next].fields);
    const cleared = Object.fromEntries(
      [...IDENTIFICATION, ...ALL_SPEC_FIELDS.filter((f) => !keep.has(f))].map(
        (k) => [k, null],
      ),
    );
    pending.current = Object.fromEntries(
      Object.entries(pending.current).filter(([k]) => !(k in cleared)),
    );
    setFamily("");
    setFamilies([]);
    setYearList([]);
    setBrandList([]);
    change({ type: next, ...cleared }, { type: next });
  };

  const numberValue = (f: string) =>
    values[f] === undefined || values[f] === null ? "" : String(values[f]);

  /** Campo numérico da ficha, com a unidade (TIP-FR-004). */
  const numberField = (f: SpecField) => (
    <TextField
      key={f}
      id={f}
      label={FIELD_LABELS[f].label}
      inputMode="numeric"
      suffix={FIELD_LABELS[f].unit}
      value={numberValue(f)}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(0, 7);
        change({ [f]: digits ? Number(digits) : null });
      }}
      error={errors[f]}
    />
  );

  const choiceField = (f: SpecField, options: Option[]) => (
    <SelectField
      key={f}
      id={f}
      label={FIELD_LABELS[f].label}
      placeholder="Escolha"
      options={options}
      value={str(f)}
      onChange={(e) => change({ [f]: e.target.value || null })}
      error={errors[f]}
    />
  );

  useEffect(() => {
    let alive = true;
    if (!brandId) return;
    loadFipe<Family[]>({ list: "models", brandId }).then((r) => {
      if (!alive) return;
      setFipeError(r.error);
      if (r.items) setFamilies(r.items);
    });
    return () => {
      alive = false;
    };
  }, [brandId]);

  useEffect(() => {
    let alive = true;
    if (!brandId || !modelId) return;
    loadFipe<{ id: string; label: string }[]>({
      list: "years",
      brandId,
      modelId,
    }).then((r) => {
      if (!alive) return;
      setFipeError(r.error);
      if (r.items) setYearList(r.items.map((x) => [x.id, x.label]));
    });
    return () => {
      alive = false;
    };
  }, [brandId, modelId]);

  const str = (k: string) => (values[k] as string | null | undefined) ?? "";
  /** Identificação vai junta: a versão depende da marca e o ano da versão. */
  const identify = (next: {
    fipeBrandId: string | null;
    fipeModelId: string | null;
    fipeYearId: string | null;
  }) => {
    // Publicado não fica sem identificação: só salva quando estiver completa.
    if (view?.status === "published" && !next.fipeYearId) {
      setValues((v) => ({ ...v, ...next }));
      return;
    }
    change(next, next);
  };

  /** Ano modelo do item escolhido ("2020 Gasolina"; "Zero KM" = ano corrente). */
  const yearOf = (yearId: string | null | undefined): number | null => {
    const label = yearList.find(([id]) => id === yearId)?.[1];
    if (!label) return null;
    const year = Number.parseInt(label, 10);
    return Number.isFinite(year) ? year : new Date().getFullYear();
  };

  const versions = families.find((f) => f.family === family)?.versions ?? [];
  const yearModel = yearOf(str("fipeYearId")) ?? view?.yearModel ?? null;
  const manufactureOptions: Option[] = yearModel
    ? [yearModel - 1, yearModel].map((y) => [String(y), String(y)])
    : [];
  const conditions = (values.conditions as Record<string, boolean>) ?? {};
  const features = (values.features as string[]) ?? [];
  const priceCents = reaisToCents(String(values.priceText ?? ""));
  const vsFipe = priceVsFipe(
    Number.isFinite(priceCents) ? priceCents : null,
    view?.fipePriceCents ?? null,
  );

  return (
    <Ctx value={ctx}>
      <div className="flex flex-col gap-4">
        <p role="status" className="text-sm text-text-3" data-testid="autosave">
          {status === "saving"
            ? "Salvando…"
            : status === "saved"
              ? "Rascunho salvo"
              : status === "error"
                ? "Não foi possível salvar"
                : "Comece pelo que tiver à mão: tudo é salvo sozinho."}
        </p>
        {message && (
          <p role="alert" className="text-sm text-caju-deep">
            {message}
          </p>
        )}

        {top}

        <Section id="identificacao" title="Identificação">
          <SelectField
            id="type"
            label="Tipo"
            options={TYPE_OPTIONS}
            value={type}
            disabled={!!view && view.status !== "draft"}
            help={
              view && view.status !== "draft"
                ? "O tipo não muda depois de publicado."
                : undefined
            }
            onChange={(e) => changeType(e.target.value as VehicleTypeSlug)}
            error={errors.type}
          />
          {fipe && fipeError && (
            <p role="alert" className="text-sm text-warn">
              {fipeError}
            </p>
          )}
          <TextField
            id="plate"
            label="Placa"
            help="A placa não aparece no anúncio. Só o final é exibido."
            className="font-mono tracking-[0.04em]"
            autoCapitalize="characters"
            maxLength={8}
            value={str("plate")}
            onChange={(e) => change({ plate: e.target.value.toUpperCase() })}
            error={errors.plate}
          />
          {!fipe && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <ListOrOther
                  key={`make-${type}`}
                  id="make"
                  label="Marca"
                  list={catalogBrands(type)}
                  value={str("make")}
                  onChange={(make) =>
                    change({ make, model: null }, { make, model: null })
                  }
                  error={errors.make}
                />
                <ListOrOther
                  key={`model-${type}-${str("make")}`}
                  id="model"
                  label="Modelo"
                  list={catalogModels(type, str("make"))}
                  value={str("model")}
                  onChange={(model) => change({ model })}
                  error={errors.model}
                />
              </div>
              <TextField
                id="yearManufacture"
                label="Ano de fabricação"
                inputMode="numeric"
                maxLength={4}
                value={numberValue("yearManufacture")}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setValues((v) => ({
                    ...v,
                    yearManufacture: digits ? Number(digits) : null,
                  }));
                  if (!digits || digits.length === 4)
                    change({ yearManufacture: digits ? Number(digits) : null });
                }}
                error={errors.yearManufacture}
              />
            </>
          )}
          {fipe && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <SelectField
                  id="fipeBrandId"
                  label={type === "onibus" ? "Marca do chassi" : "Marca"}
                  placeholder="Escolha a marca"
                  groups={
                    carLike && popularBrands(brandList).length
                      ? [
                          {
                            label: "Mais procuradas",
                            options: popularBrands(brandList),
                          },
                          { label: "Todas as marcas", options: brandList },
                        ]
                      : undefined
                  }
                  options={
                    carLike && popularBrands(brandList).length ? [] : brandList
                  }
                  value={str("fipeBrandId")}
                  onChange={(e) => {
                    setFamily("");
                    setFamilies([]);
                    setYearList([]);
                    identify({
                      fipeBrandId: e.target.value || null,
                      fipeModelId: null,
                      fipeYearId: null,
                    });
                  }}
                  error={errors.fipeBrandId}
                />
                <SelectField
                  id="model"
                  label="Modelo"
                  placeholder="Escolha o modelo"
                  disabled={!brandId || !families.length}
                  options={families.map((f) => [f.family, f.family] as const)}
                  value={family}
                  onChange={(e) => {
                    setFamily(e.target.value);
                    setYearList([]);
                    identify({
                      fipeBrandId: brandId ?? null,
                      fipeModelId: null,
                      fipeYearId: null,
                    });
                  }}
                />
              </div>
              <SelectField
                id="fipeModelId"
                label="Versão"
                placeholder="Escolha a versão"
                disabled={!family}
                options={versions.map((v) => [v.id, v.name] as const)}
                value={str("fipeModelId")}
                onChange={(e) => {
                  setYearList([]);
                  identify({
                    fipeBrandId: brandId ?? null,
                    fipeModelId: e.target.value || null,
                    fipeYearId: null,
                  });
                }}
                error={errors.fipeModelId}
              />
              <div className="grid grid-cols-2 gap-3">
                <div className="order-2">
                  <SelectField
                    id="fipeYearId"
                    label="Ano modelo"
                    placeholder="Ano"
                    disabled={!modelId || !yearList.length}
                    options={yearList}
                    value={str("fipeYearId")}
                    onChange={(e) => {
                      const fipeYearId = e.target.value || null;
                      const year = yearOf(fipeYearId);
                      const made = values.yearManufacture as
                        number | null | undefined;
                      // Fabricação fora da janela do novo ano modelo vira o próprio ano.
                      if (year && made && (made > year || made < year - 1))
                        change(
                          { yearManufacture: year },
                          { yearManufacture: year },
                        );
                      identify({
                        fipeBrandId: brandId ?? null,
                        fipeModelId: modelId ?? null,
                        fipeYearId,
                      });
                    }}
                    error={errors.fipeYearId}
                  />
                </div>
                <div className="order-1">
                  <SelectField
                    id="yearManufacture"
                    label="Ano fabricação"
                    placeholder="Ano"
                    disabled={!yearModel}
                    options={manufactureOptions}
                    value={
                      values.yearManufacture
                        ? String(values.yearManufacture)
                        : ""
                    }
                    onChange={(e) =>
                      change({
                        yearManufacture: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      })
                    }
                    error={errors.yearManufacture}
                  />
                </div>
              </div>
            </>
          )}
        </Section>

        <Section id="ficha" title="Ficha técnica">
          {has("mileageKm") && (
            <TextField
              id="mileageKm"
              label="Quilometragem"
              inputMode="numeric"
              suffix="km"
              value={numberValue("mileageKm")}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "");
                change({ mileageKm: digits ? Number(digits) : null });
              }}
              error={errors.mileageKm}
            />
          )}
          {has("hoursUsed") && numberField("hoursUsed")}
          <div className="grid grid-cols-2 gap-3">
            {has("transmission") && (
              <SelectField
                id="transmission"
                label="Câmbio"
                placeholder="Escolha"
                options={entries(TRANSMISSIONS)}
                value={str("transmission")}
                onChange={(e) =>
                  e.target.value && change({ transmission: e.target.value })
                }
                error={errors.transmission}
              />
            )}
            {has("fuel") && (
              <SelectField
                id="fuel"
                label="Combustível"
                placeholder="Escolha"
                options={entries(FUELS)}
                value={str("fuel")}
                onChange={(e) =>
                  e.target.value && change({ fuel: e.target.value })
                }
                error={errors.fuel}
              />
            )}
            {has("body") && (
              <SelectField
                id="body"
                label="Carroceria"
                placeholder="Escolha"
                options={entries(BODIES)}
                value={str("body")}
                onChange={(e) =>
                  e.target.value && change({ body: e.target.value })
                }
                error={errors.body}
              />
            )}
            {carLike && (
              <SelectField
                id="doors"
                label="Portas"
                placeholder="Escolha"
                options={DOORS.map((d) => [String(d), String(d)] as const)}
                value={values.doors ? String(values.doors) : ""}
                onChange={(e) =>
                  e.target.value && change({ doors: Number(e.target.value) })
                }
                error={errors.doors}
              />
            )}
            {has("displacementCc") && numberField("displacementCc")}
            {has("starter") && choiceField("starter", entries(STARTERS))}
            {has("axles") && numberField("axles")}
            {has("traction") &&
              choiceField(
                "traction",
                TRACTIONS.map((t) => [t, t] as const),
              )}
            {has("loadCapacityKg") && numberField("loadCapacityKg")}
            {has("passengers") && numberField("passengers")}
            {has("powerHp") && numberField("powerHp")}
            {has("machineCategory") &&
              choiceField("machineCategory", entries(MACHINE_CATEGORIES))}
            {has("seats") && numberField("seats")}
            {has("beds") && numberField("beds")}
            {has("rangeKm") && numberField("rangeKm")}
            {has("motorW") && numberField("motorW")}
            {has("wheelSize") && numberField("wheelSize")}
            <TextField
              id="color"
              label="Cor"
              maxLength={30}
              value={str("color")}
              onChange={(e) => change({ color: e.target.value })}
              error={errors.color}
            />
            {carLike && (
              <TextField
                id="engine"
                label="Motor"
                placeholder="1.0"
                maxLength={10}
                value={str("engine")}
                onChange={(e) => change({ engine: e.target.value })}
                error={errors.engine}
              />
            )}
          </div>
          {has("bodyMake") && (
            <ListOrOther
              id="bodyMake"
              label={FIELD_LABELS.bodyMake.label}
              list={Object.keys(BUS_BODIES)}
              value={str("bodyMake")}
              onChange={(bodyMake) => change({ bodyMake })}
              error={errors.bodyMake}
            />
          )}
        </Section>

        <Section id="preco" title="Preço">
          <MoneyField
            id="price"
            label="Preço de venda"
            value={String(values.priceText ?? "")}
            onChange={(e) => {
              const cents = reaisToCents(e.target.value);
              change(
                { priceText: e.target.value },
                !e.target.value.trim()
                  ? { priceCents: null }
                  : Number.isFinite(cents)
                    ? { priceCents: cents }
                    : {},
              );
            }}
            error={errors.priceCents}
          />
          {view?.fipePriceCents ? (
            <p
              className="rounded-input bg-ok-soft p-3 text-sm text-ok"
              data-testid="fipe-reference"
            >
              FIPE {view.fipeMonth}: <strong>{brl(view.fipePriceCents)}</strong>
              {vsFipe && <> · {vsFipe}</>}
            </p>
          ) : null}
        </Section>

        <Section id="condicoes" title="Condições">
          {CONDITION_ITEMS.map(([key, label]) => (
            <YesNo
              key={key}
              name={`condition-${key}`}
              label={label}
              value={conditions[key] ?? null}
              onChange={(v) =>
                change({ conditions: { ...conditions, [key]: v } })
              }
            />
          ))}
        </Section>

        <Section id="historico" title="Histórico do veículo">
          {HISTORY_ITEMS.map(([key, label]) => (
            <YesNo
              key={key}
              name={`condition-${key}`}
              label={label}
              value={conditions[key] ?? null}
              onChange={(v) =>
                change({ conditions: { ...conditions, [key]: v } })
              }
            />
          ))}
        </Section>

        <Section id="itens" title="Itens do veículo">
          <p className="text-sm text-text-3">{features.length} selecionados</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(FEATURES).map(([key, label]) => {
              const on = features.includes(key);
              return (
                <Chip
                  key={key}
                  active={on}
                  className="h-11"
                  onClick={() =>
                    change({
                      features: on
                        ? features.filter((f) => f !== key)
                        : [...features, key],
                    })
                  }
                >
                  {label}
                </Chip>
              );
            })}
          </div>
        </Section>

        <Section id="descricao" title="Descrição">
          <TextAreaField
            id="description"
            label="Conte o que o comprador precisa saber"
            max={MAX_DESCRIPTION}
            value={str("description")}
            onChange={(e) => change({ description: e.target.value })}
            error={errors.description}
          />
        </Section>

        <Section id="divulgacao" title="Divulgação">
          <Toggle
            title="Divulgar na CajuGo"
            caption="O mesmo veículo aparece no seu catálogo e na vitrine CajuGo; mudou aqui, muda em todos."
            checked={!!values.shareOnCajugo}
            onChange={(e) => change({ shareOnCajugo: e.target.checked })}
          />
          <TextField
            id="contactWhatsapp"
            label="WhatsApp do anúncio"
            type="tel"
            inputMode="tel"
            value={str("contactWhatsapp").replace(/^55/, "")}
            onChange={(e) => change({ contactWhatsapp: e.target.value })}
            error={errors.contactWhatsapp}
          />
        </Section>
        <ProvenanceSection initial={initial?.provenance} />
        {bottom}
      </div>
    </Ctx>
  );
}
