import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, Chip, Input, Label, Tabs, TextField } from '@heroui/react';
import { brandHelpers } from '../config/brand.js';

// Campo de texto do perfil em HeroUI v3 (TextField + Label + Input).
// Sem `value` quando não controlado: o formulário de autenticação lê os valores via FormData.
function ProfileTextField({ name, type, label, value, onChange, required, className = 'w-full', inputClassName = 'field-control', ...inputProps }) {
  return (
    <TextField
      name={name}
      type={type}
      isRequired={required}
      validationBehavior="native"
      value={value}
      onChange={onChange}
      className={className}
    >
      <Label className="field-label">{required && typeof label === 'string' ? label.replace(/\s*\*\s*$/, '') : label}</Label>
      <Input className={inputClassName} {...inputProps} />
    </TextField>
  );
}
import { apiClient } from '../api/client.js';
import {
  THEME_PALETTES,
  applyPalette,
  applyTheme,
  getCurrentPalette,
  getCurrentTheme,
} from '../utils/theme.js';
import { showToast } from '../utils/format.js';
import { MatrixLoader } from '../components/PageLoaders.jsx';
import { CustomerOrders } from '../components/CustomerOrders.jsx';
import { BillingReviewPanel } from '../components/BillingReviewPanel.jsx';

export function ProfilePage() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [authTab, setAuthTab] = useState('login');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const [selectedTheme, setSelectedTheme] = useState(() => getCurrentTheme());
  const [selectedPalette, setSelectedPalette] = useState(() => getCurrentPalette());
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');

  useEffect(() => {
    let active = true;
    apiClient
      .getProfile()
      .then((res) => {
        if (!active) return;
        if (res.authenticated && res.profile) {
          setProfile(res.profile);
          setNameInput(res.profile.name || '');
          setPhoneInput(res.profile.phone || '');
          const t = res.profile.preferred_theme === 'dark' ? 'dark' : 'light';
          setSelectedTheme(res.profile.preferred_theme || 'light');
          setSelectedPalette(res.profile.preferred_palette || 'botanico');
          applyTheme(t, { persist: true });
          applyPalette(res.profile.preferred_palette || 'botanico', { persist: true });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleThemePick = (mode) => {
    setSelectedTheme(mode);
    const resolved =
      mode === 'system'
        ? window.matchMedia?.('(prefers-color-scheme: dark)')?.matches
          ? 'dark'
          : 'light'
        : mode;
    applyTheme(resolved, { persist: true });
  };

  const handlePalettePick = (paletteId) => {
    setSelectedPalette(paletteId);
    applyPalette(paletteId, { persist: true });
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);
    const fd = new FormData(e.target);
    try {
      const res =
        authTab === 'register'
          ? await apiClient.registerProfile({
              name: fd.get('name'),
              email: fd.get('email'),
              password: fd.get('password'),
              phone: fd.get('phone') || '',
              preferred_theme: selectedTheme,
              preferred_palette: selectedPalette,
            })
          : await apiClient.loginProfile({
              email: fd.get('email'),
              password: fd.get('password'),
            });

      setProfile(res.profile);
      setNameInput(res.profile.name || '');
      setPhoneInput(res.profile.phone || '');
      if (authTab === 'login') {
        const resolved =
          res.profile.preferred_theme === 'system'
            ? window.matchMedia?.('(prefers-color-scheme: dark)')?.matches
              ? 'dark'
              : 'light'
            : res.profile.preferred_theme;
        setSelectedTheme(res.profile.preferred_theme || 'light');
        setSelectedPalette(res.profile.preferred_palette || 'botanico');
        applyTheme(resolved, { persist: true });
        applyPalette(res.profile.preferred_palette || 'botanico', { persist: true });
      }
      showToast('Sessão iniciada no perfil!', { variant: 'success' });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!profile) {
      showToast('Tema aplicado neste dispositivo! Entre na sua conta para salvar na nuvem.', { variant: 'success' });
      return;
    }
    setSaving(true);
    try {
      const res = await apiClient.updateProfilePreferences({
        name: nameInput,
        phone: phoneInput,
        preferred_theme: selectedTheme,
        preferred_palette: selectedPalette,
      });
      setProfile(res.profile);
      showToast('Preferências de perfil e tema salvas no servidor!', { variant: 'success' });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await apiClient.logoutProfile().catch(() => {});
    setProfile(null);
    showToast('Você saiu do seu perfil.', { variant: 'success' });
  };

  return (
    <section className="container" style={{ paddingBlock: '2.5rem 4rem', maxWidth: '920px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
        <div>
          <Chip color="accent" variant="soft" size="sm" className="font-semibold mb-2">
            Área do cliente
          </Chip>
          <h1 className="display-heading" style={{ fontSize: '2.25rem' }}>
            Minha conta
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
            Acompanhe seus pedidos, dados de contato e preferências do site.
          </p>
        </div>
        {profile ? (
          <Button type="button" variant="outline" onPress={handleLogout}>
            Sair da conta
          </Button>
        ) : null}
      </div>

      {loading ? (
        <Card className="p-6 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none">
          <MatrixLoader variant="scan" label="Carregando seu perfil…" />
        </Card>
      ) : (
        <div className={`account-sections${profile ? '' : ' is-guest'}`} style={{ display: 'grid', gap: '1.25rem' }}>
          {errorMsg ? (
            <Alert status="danger">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Description>{errorMsg}</Alert.Description>
              </Alert.Content>
            </Alert>
          ) : null}

          {/* Painel do cliente — revisão de cobrança com transições */}
          <section className="billing-preview" aria-labelledby="billing-preview-title">
            <div className="billing-preview__head">
              <div>
                <span className="eyebrow">Painel do cliente</span>
                <h2
                  id="billing-preview-title"
                  className="display-heading"
                  style={{ fontSize: '1.45rem', margin: '0.15rem 0 0' }}
                >
                  Sua rotina, avisos e cobranças em um só lugar.
                </h2>
                <p>
                  Arraste os manipulados para organizar a rotina. Quando uma cobrança chega, a
                  revisão abre automaticamente.
                </p>
              </div>
              <Chip color="accent" variant="soft" size="sm" className="font-semibold">
                Prévia
              </Chip>
            </div>
            <BillingReviewPanel profile={profile} />
          </section>

          {profile ? <CustomerOrders profile={profile} /> : null}

          {/* Aparência e Paleta de Cores */}
          <Card className="account-card p-6 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none">
            <h2 className="display-heading" style={{ fontSize: '1.45rem', marginBottom: '0.75rem' }}>
              Aparência e Paleta de Cores
            </h2>

            <div style={{ display: 'grid', gap: '1.25rem' }}>
              <div>
                <div className="field-label" style={{ marginBottom: '0.5rem' }}>
                  Modo de Exibição
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {[
                    { id: 'light', label: 'Claro' },
                    { id: 'dark', label: 'Escuro' },
                    { id: 'system', label: 'Automático (Sistema)' },
                  ].map((m) => (
                    <Button
                      key={m.id}
                      type="button"
                      variant={selectedTheme === m.id ? 'primary' : 'outline'}
                      size="sm"
                      className="rounded-sm font-semibold"
                      onPress={() => handleThemePick(m.id)}
                    >
                      {m.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div>
                <div className="field-label" style={{ marginBottom: '0.5rem' }}>
                  Paleta de Cores do Site
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '0.75rem' }}>
                  {THEME_PALETTES.map((pal) => {
                    const active = selectedPalette === pal.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        data-palette-option={pal.id}
                        onClick={() => handlePalettePick(pal.id)}
                        style={{
                          textAlign: 'left',
                          padding: '0.85rem',
                          border: active ? `2px solid ${pal.swatch}` : '1px solid var(--border-subtle)',
                          background: 'var(--bg-surface)',
                          cursor: 'pointer',
                          display: 'grid',
                          gap: '0.35rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span
                            style={{
                              width: '22px',
                              height: '22px',
                              borderRadius: '999px',
                              background: pal.swatch,
                              display: 'inline-block',
                            }}
                          />
                          {active ? (
                            <Chip color="accent" variant="soft" size="sm">
                              Ativo
                            </Chip>
                          ) : null}
                        </div>
                        <strong style={{ fontSize: '0.88rem' }}>{pal.name}</strong>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          {pal.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>

          {/* Dados do Perfil ou Login/Cadastro */}
          {profile ? (
            <Card className="account-card p-6 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none">
              <h2 className="display-heading" style={{ fontSize: '1.45rem', marginBottom: '0.75rem' }}>
                Seus Dados ({profile.email})
              </h2>
              <form onSubmit={handleSavePreferences} style={{ display: 'grid', gap: '0.85rem' }}>
                <div className="field-grid cols-2">
                  <ProfileTextField
                    id="prof-name"
                    label="Nome completo"
                    required
                    value={nameInput}
                    onChange={setNameInput}
                  />
                  <ProfileTextField
                    id="prof-phone"
                    label="WhatsApp"
                    inputClassName="field-control tabular-nums"
                    placeholder={brandHelpers.phonePlaceholder}
                    value={phoneInput}
                    onChange={setPhoneInput}
                  />
                </div>
                <Button type="submit" variant="primary" isDisabled={saving} className="justify-self-start rounded-sm font-semibold">
                  {saving ? 'Salvando…' : 'Salvar perfil e tema no servidor'}
                </Button>
              </form>
            </Card>
          ) : (
            <Card className="account-card account-auth-card p-6 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none">
              <h2 className="display-heading" style={{ fontSize: '1.45rem', marginBottom: '0.35rem' }}>
                Acesse sua conta
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginBottom: '1rem' }}>
                Entre ou crie sua conta para acompanhar pedidos, status de entrega e histórico.
              </p>
              <Tabs selectedKey={authTab} onSelectionChange={(k) => setAuthTab(String(k))}>
                <Tabs.ListContainer className="mb-4">
                  <Tabs.List aria-label="Acesso ao perfil">
                    <Tabs.Tab id="login">
                      Entrar
                      <Tabs.Indicator />
                    </Tabs.Tab>
                    <Tabs.Tab id="register">
                      Criar Conta
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  </Tabs.List>
                </Tabs.ListContainer>

                <form onSubmit={handleAuthSubmit} style={{ display: 'grid', gap: '0.85rem' }}>
                  {authTab === 'register' ? (
                    <div className="field-grid cols-2">
                      <ProfileTextField
                        id="auth-name"
                        name="name"
                        label="Nome completo *"
                        required
                        placeholder="Seu nome"
                      />
                      <ProfileTextField
                        id="auth-phone"
                        name="phone"
                        label="WhatsApp (opcional)"
                        inputClassName="field-control tabular-nums"
                        placeholder={brandHelpers.phonePlaceholder}
                      />
                    </div>
                  ) : null}

                  <div className="field-grid cols-2">
                    <ProfileTextField
                      id="auth-email"
                      name="email"
                      type="email"
                      label="E-mail *"
                      required
                      placeholder="voce@email.com"
                    />
                    <ProfileTextField
                      id="auth-pass"
                      name="password"
                      type="password"
                      label="Senha *"
                      required
                      minLength={6}
                      placeholder="Mínimo 6 caracteres"
                    />
                  </div>

                  <Button type="submit" variant="primary" isDisabled={saving} className="justify-self-start rounded-sm font-semibold">
                    {saving ? 'Processando…' : authTab === 'register' ? 'Criar perfil e salvar tema' : 'Entrar no perfil'}
                  </Button>
                </form>
              </Tabs>
            </Card>
          )}
        </div>
      )}
    </section>
  );
}
