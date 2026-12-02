"use client";

import { useState, useCallback, useEffect } from "react";
import {
  Plus,
  Trash,
  SlidersHorizontal,
  Flask,
  Key,
  PencilSimple,
  X,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { providersService, type ProviderConfig } from "@/lib/api/services/providers.service";
import { useAuth } from "@/components/providers/auth-provider";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";

interface ProviderEntry {
  id: string;
  provider: string;
  model: string;
  endpoint?: string;
  isDefault: boolean;
  isShared: boolean;
  advanced?: {
    temperature?: number;
    topP?: number;
    maxTokens?: number;
    streaming?: boolean;
    timeout?: number;
  };
}

function fromApiConfig(cfg: ProviderConfig): ProviderEntry {
  const entry: ProviderEntry = {
    id: cfg.id,
    provider: cfg.provider,
    model: cfg.model,
    isDefault: cfg.is_default,
    isShared: Boolean(cfg.is_shared),
  };

  if (cfg.endpoint !== undefined && cfg.endpoint !== null && cfg.endpoint !== "") {
    entry.endpoint = cfg.endpoint;
  }

  if (cfg.config) {
    const adv: NonNullable<ProviderEntry["advanced"]> = {};
    const c = cfg.config;
    if (typeof c.temperature === "number") adv.temperature = c.temperature;
    if (typeof c.top_p === "number") adv.topP = c.top_p;
    if (typeof c.max_tokens === "number") adv.maxTokens = c.max_tokens;
    if (typeof c.streaming === "boolean") adv.streaming = c.streaming;
    if (typeof c.timeout === "number") adv.timeout = c.timeout;
    if (Object.keys(adv).length > 0) entry.advanced = adv;
  }

  return entry;
}

const PROVIDER_OPTIONS = [
  "OpenAI",
  "Anthropic",
  "Google",
  "Groq",
  "OpenRouter",
  "Ollama",
  "Custom",
] as const;

const EMPTY_ADVANCED = {
  temperature: 0.7,
  topP: 1,
  maxTokens: 4096,
  streaming: true,
  timeout: 60,
};

export function AIProviderSettings() {
  const { isAdmin } = useAuth();
  const [providers, setProviders] = useState<ProviderEntry[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    providersService
      .list()
      .then((data) => setProviders(data.map(fromApiConfig)))
      .catch((e) => {
        toast.error("Failed to load providers");
        console.warn("Failed to load providers", e);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const refreshProviders = useCallback(() => {
    providersService
      .list()
      .then((data) => setProviders(data.map(fromApiConfig)))
      .catch((e) => {
        toast.error("Failed to refresh providers");
        console.warn("Failed to refresh providers", e);
      });
  }, []);

  const [formProvider, setFormProvider] = useState<string>("OpenAI");
  const [formApiKey, setFormApiKey] = useState("");
  const [formModel, setFormModel] = useState("");
  const [formEndpoint, setFormEndpoint] = useState("");
  const [formIsDefault, setFormIsDefault] = useState(false);
  const [formIsShared, setFormIsShared] = useState(true);
  const [formAdvanced, setFormAdvanced] = useState(false);
  const [formAdvConfig, setFormAdvConfig] = useState({ ...EMPTY_ADVANCED });

  const resetForm = useCallback(() => {
    setFormProvider("OpenAI");
    setFormApiKey("");
    setFormModel("");
    setFormEndpoint("");
    setFormIsDefault(false);
    setFormIsShared(true);
    setFormAdvanced(false);
    setFormAdvConfig({ ...EMPTY_ADVANCED });
    setEditingId(null);
  }, []);

  const startEdit = useCallback((p: ProviderEntry) => {
    setEditingId(p.id);
    setFormProvider(p.provider);
    setFormApiKey("");
    setFormModel(p.model);
    setFormEndpoint(p.endpoint || "");
    setFormIsDefault(p.isDefault);
    setFormIsShared(p.isShared);
    if (p.advanced) {
      setFormAdvanced(true);
      setFormAdvConfig({
        temperature: p.advanced.temperature ?? EMPTY_ADVANCED.temperature,
        topP: p.advanced.topP ?? EMPTY_ADVANCED.topP,
        maxTokens: p.advanced.maxTokens ?? EMPTY_ADVANCED.maxTokens,
        streaming: p.advanced.streaming ?? EMPTY_ADVANCED.streaming,
        timeout: p.advanced.timeout ?? EMPTY_ADVANCED.timeout,
      });
    } else {
      setFormAdvanced(false);
      setFormAdvConfig({ ...EMPTY_ADVANCED });
    }
    setIsAdding(true);
  }, []);

  const handleSave = useCallback(async () => {
    if (!formProvider || !formModel) return;
    if (!editingId && !formApiKey) return;

    const advPayload = formAdvanced
      ? {
          temperature: formAdvConfig.temperature,
          top_p: formAdvConfig.topP,
          max_tokens: formAdvConfig.maxTokens,
          streaming: formAdvConfig.streaming,
          timeout: formAdvConfig.timeout,
        }
      : undefined;

    try {
      if (editingId) {
        await providersService.update(editingId, {
          provider: formProvider,
          model: formModel,
          ...(formApiKey ? { api_key: formApiKey } : {}),
          endpoint: formEndpoint,
          is_default: formIsDefault,
          ...(isAdmin ? { is_shared: formIsShared } : {}),
          ...(advPayload ? { config: advPayload } : {}),
        });
        toast.success(`Provider "${formProvider}" updated.`);
      } else {
        await providersService.create({
          provider: formProvider,
          api_key: formApiKey,
          model: formModel,
          ...(formEndpoint ? { endpoint: formEndpoint } : {}),
          is_default: formIsDefault,
          ...(isAdmin ? { is_shared: formIsShared } : {}),
          ...(advPayload ? { config: advPayload } : {}),
        });
        toast.success(`Provider "${formProvider}" added.`);
      }

      resetForm();
      setIsAdding(false);
      refreshProviders();
    } catch (e) {
      toast.error((e as Error).message || "Failed to save provider");
    }
  }, [editingId, formProvider, formApiKey, formModel, formEndpoint, formIsDefault, formIsShared, formAdvanced, formAdvConfig, isAdmin, resetForm, refreshProviders]);

  const handleDelete = useCallback(async (id: string) => {
    try {
      await providersService.delete(id);
      setDeleteConfirm(null);
      toast.success("Provider removed.");
      refreshProviders();
    } catch (e) {
      toast.error((e as Error).message || "Failed to remove provider");
    }
  }, [refreshProviders]);

  const handleTest = useCallback(async (id: string) => {
    setTestingId(id);
    try {
      await providersService.test(id);
      toast.success("Connection test passed.");
    } catch (e) {
      toast.error((e as Error).message || "Connection test failed");
    } finally {
      setTestingId(null);
    }
  }, []);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-[15px]">AI Providers</CardTitle>
          <CardDescription>
            Configure encrypted API keys and model settings for external AI providers.
          </CardDescription>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => {
            if (isAdding) {
              resetForm();
              setIsAdding(false);
            } else {
              resetForm();
              setIsAdding(true);
            }
          }}
        >
          <Plus data-icon="inline-start" />
          <span>Add Provider</span>
        </Button>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {isAdding && (
          <Card className="bg-surface-l2 border-border py-4">
            <CardHeader className="px-4 pb-2 flex-row items-center justify-between space-y-0">
              <CardTitle className="text-[13px] font-mono uppercase tracking-wider">
                {editingId ? "Edit Provider" : "New Provider"}
              </CardTitle>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => {
                  resetForm();
                  setIsAdding(false);
                }}
              >
                <X />
              </Button>
            </CardHeader>

            <CardContent className="px-4 flex flex-col gap-4">
              <FieldGroup className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Field>
                  <FieldLabel>Provider</FieldLabel>
                  <Select value={formProvider} onValueChange={setFormProvider}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select provider" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {PROVIDER_OPTIONS.map((p) => (
                          <SelectItem key={p} value={p}>
                            {p}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel htmlFor="provider-model">Model</FieldLabel>
                  <Input
                    id="provider-model"
                    type="text"
                    value={formModel}
                    onChange={(e) => setFormModel(e.target.value)}
                    placeholder="e.g. claude-sonnet-4-20250514"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="provider-apikey">
                    API Key {editingId && <span className="text-muted-foreground/70 font-normal">(leave blank to keep)</span>}
                  </FieldLabel>
                  <Input
                    id="provider-apikey"
                    type="password"
                    value={formApiKey}
                    onChange={(e) => setFormApiKey(e.target.value)}
                    placeholder={editingId ? "•••••••• (unchanged)" : "sk-..."}
                    autoComplete="off"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="provider-endpoint">
                    Endpoint <span className="text-muted-foreground/70 font-normal">(optional)</span>
                  </FieldLabel>
                  <Input
                    id="provider-endpoint"
                    type="text"
                    value={formEndpoint}
                    onChange={(e) => setFormEndpoint(e.target.value)}
                    placeholder="https://api.openai.com/v1"
                  />
                </Field>
              </FieldGroup>

              <div className="flex flex-wrap items-center gap-5">
                <label className="flex items-center gap-2 text-[13px] text-muted-foreground cursor-pointer select-none">
                  <Checkbox
                    checked={formIsDefault}
                    onCheckedChange={(v) => setFormIsDefault(Boolean(v))}
                  />
                  <span>Set as default</span>
                </label>

                {isAdmin && (
                  <label className="flex items-center gap-2 text-[13px] text-muted-foreground cursor-pointer select-none">
                    <Checkbox
                      checked={formIsShared}
                      onCheckedChange={(v) => setFormIsShared(Boolean(v))}
                    />
                    <span>Share with workspace members</span>
                  </label>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setFormAdvanced(!formAdvanced)}
                  className={formAdvanced ? "text-primary" : undefined}
                >
                  <SlidersHorizontal />
                  <span>Advanced</span>
                </Button>
              </div>

              {formAdvanced && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 p-3.5 rounded-lg border border-border bg-surface-l3">
                  <Field>
                    <FieldLabel>Temperature ({formAdvConfig.temperature.toFixed(1)})</FieldLabel>
                    <input
                      type="range"
                      min="0"
                      max="2"
                      step="0.1"
                      value={formAdvConfig.temperature}
                      onChange={(e) =>
                        setFormAdvConfig((prev) => ({
                          ...prev,
                          temperature: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-brand-accent"
                    />
                  </Field>

                  <Field>
                    <FieldLabel>Top P ({formAdvConfig.topP.toFixed(2)})</FieldLabel>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={formAdvConfig.topP}
                      onChange={(e) =>
                        setFormAdvConfig((prev) => ({
                          ...prev,
                          topP: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-brand-accent"
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="provider-max-tokens">Max Tokens</FieldLabel>
                    <Input
                      id="provider-max-tokens"
                      type="number"
                      min={1}
                      max={200000}
                      value={formAdvConfig.maxTokens}
                      onChange={(e) =>
                        setFormAdvConfig((prev) => ({
                          ...prev,
                          maxTokens: parseInt(e.target.value, 10) || 4096,
                        }))
                      }
                      className="font-mono h-8"
                    />
                  </Field>

                  <Field>
                    <FieldLabel>Streaming</FieldLabel>
                    <label className="flex items-center gap-2 pt-1 cursor-pointer text-[13px] text-muted-foreground">
                      <Checkbox
                        checked={formAdvConfig.streaming}
                        onCheckedChange={(v) =>
                          setFormAdvConfig((prev) => ({
                            ...prev,
                            streaming: Boolean(v),
                          }))
                        }
                      />
                      <span>{formAdvConfig.streaming ? "Enabled" : "Disabled"}</span>
                    </label>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="provider-timeout">Timeout (s)</FieldLabel>
                    <Input
                      id="provider-timeout"
                      type="number"
                      min={5}
                      max={600}
                      value={formAdvConfig.timeout}
                      onChange={(e) =>
                        setFormAdvConfig((prev) => ({
                          ...prev,
                          timeout: parseInt(e.target.value, 10) || 60,
                        }))
                      }
                      className="font-mono h-8"
                    />
                  </Field>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSave}
                  disabled={!formProvider || !formModel || (!editingId && !formApiKey)}
                >
                  {editingId ? "Update Provider" : "Save Provider"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    resetForm();
                    setIsAdding(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {providers.length > 0 && (
          <div className="flex flex-col gap-2.5">
            {providers.map((p) => (
              <div
                key={p.id}
                className="p-4 rounded-lg border border-border bg-surface-l2 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[14.5px] font-medium text-foreground">{p.provider}</span>
                      {p.isDefault && <Badge variant="accent">Default</Badge>}
                      {p.isShared && <Badge variant="secondary">Shared</Badge>}
                    </div>
                    <span className="text-[12.5px] text-muted-foreground font-mono">{p.model}</span>
                  </div>

                  <Badge variant="outline" className="font-mono gap-1">
                    <Key className="size-3 text-primary" />
                    <span>Encrypted</span>
                  </Badge>
                </div>

                {p.advanced && (
                  <div className="flex flex-wrap items-center gap-4 text-[12px] text-muted-foreground font-mono">
                    <span>temp: {p.advanced.temperature}</span>
                    <span>top_p: {p.advanced.topP}</span>
                    <span>max_tokens: {p.advanced.maxTokens}</span>
                    <span>streaming: {p.advanced.streaming ? "on" : "off"}</span>
                    <span>timeout: {p.advanced.timeout}s</span>
                  </div>
                )}

                {p.endpoint && (
                  <div className="text-[12px] text-muted-foreground font-mono truncate">{p.endpoint}</div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={() => handleTest(p.id)}
                    disabled={testingId === p.id}
                  >
                    {testingId === p.id ? <Spinner /> : <Flask />}
                    <span>Test Connection</span>
                  </Button>

                  <Button type="button" variant="secondary" size="xs" onClick={() => startEdit(p)}>
                    <PencilSimple />
                    <span>Edit</span>
                  </Button>

                  {deleteConfirm === p.id ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12px] text-destructive font-medium">Confirm delete?</span>
                      <Button type="button" variant="danger" size="xs" onClick={() => handleDelete(p.id)}>
                        Yes
                      </Button>
                      <Button type="button" variant="ghost" size="xs" onClick={() => setDeleteConfirm(null)}>
                        No
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => setDeleteConfirm(p.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash />
                      <span>Remove</span>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {isLoading && (
          <div className="p-6 rounded-lg border border-border bg-surface-l2 flex flex-col items-center gap-2">
            <Spinner />
            <p className="text-[13px] text-muted-foreground">Loading providers…</p>
          </div>
        )}

        {!isLoading && providers.length === 0 && !isAdding && (
          <div className="p-6 rounded-lg border border-border bg-surface-l2 text-center">
            <p className="text-[13px] text-muted-foreground italic">
              No AI providers configured. Add one to enable the AI assistant.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
