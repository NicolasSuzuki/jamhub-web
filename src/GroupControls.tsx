import {useEffect, useId, useRef, useState} from 'react';
import {DEFAULT_GROUP_COLOR, GROUP_COLORS, groupName, validateGroupName, type CustomGroup, type GroupColor} from './groups';

type SaveGroup = (group: CustomGroup) => boolean;

export function GroupBadge({group}: {group: CustomGroup}) {
  return <span className="group-badge" data-color={group.color}>{group.name}</span>;
}

function GroupEditor({groups, editing, onSave, onCancel}: {
  groups: readonly CustomGroup[]; editing?: CustomGroup; onSave: SaveGroup; onCancel: () => void;
}) {
  const [name, setName] = useState(editing?.name ?? '');
  const [color, setColor] = useState<GroupColor>(editing?.color ?? DEFAULT_GROUP_COLOR);
  const [error, setError] = useState('');
  const errorId = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  useEffect(() => {nameInput.current?.focus();}, []);
  function save() {
    const issue = validateGroupName(name, groups, editing?.id);
    if (issue) {setError(issue); return;}
    const group = {id: editing?.id ?? 'group-' + crypto.randomUUID(), name: groupName(name), color};
    if (!onSave(group)) setError('Não foi possível salvar o grupo. Recarregue e tente novamente.');
  }
  return <div className="group-editor">
    <label>Nome do grupo<input ref={nameInput} value={name} onChange={event => {setName(event.target.value); setError('');}}
      aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined}
      onKeyDown={event => {if (event.key === 'Enter') {event.preventDefault(); save();}}} /></label>
    <label>Cor do grupo<select value={color} onChange={event => setColor(event.target.value as GroupColor)}>
      {GROUP_COLORS.map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
    </select></label>
    <span className="group-badge" data-color={color}>Prévia</span>
    {error && <p id={errorId} role="alert" className="form-feedback error">{error}</p>}
    <div className="controls"><button type="button" className="primary" onClick={save}>{editing ? 'Salvar grupo' : 'Criar grupo'}</button>
      <button type="button" onClick={onCancel}>Cancelar grupo</button></div>
  </div>;
}

export function GroupPicker({groups, selected, onChange, onCreate}: {
  groups: readonly CustomGroup[]; selected: readonly string[]; onChange: (ids: string[]) => void; onCreate: SaveGroup;
}) {
  const [creating, setCreating] = useState(false);
  const createButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (!creating && restoreFocus.current) {
      restoreFocus.current = false;
      createButton.current?.focus();
    }
  }, [creating]);
  function closeEditor() {restoreFocus.current = true; setCreating(false);}
  return <div className="group-picker">
    <fieldset className="group-picker-field"><legend>Grupos da música</legend>
      {groups.length === 0 && <p className="muted">Nenhum grupo cadastrado.</p>}
      <div className="groups">{groups.map(group => <label key={group.id}>
        <input type="checkbox" checked={selected.includes(group.id)} onChange={event => onChange(event.target.checked
          ? [...selected, group.id] : selected.filter(id => id !== group.id))} /><GroupBadge group={group} />
      </label>)}</div>
    </fieldset>
    {creating ? <GroupEditor groups={groups} onCancel={closeEditor} onSave={group => {
      if (!onCreate(group)) return false;
      onChange([...selected, group.id]); closeEditor(); return true;
    }} /> : <button ref={createButton} type="button" onClick={() => setCreating(true)}>Criar novo grupo</button>}
  </div>;
}

export function SongGroupEditor({groups, selected, onSave, onCreate}: {
  groups: readonly CustomGroup[]; selected: readonly string[]; onSave: (ids: string[]) => boolean; onCreate: SaveGroup;
}) {
  const [draft, setDraft] = useState<string[]>();
  const editButton = useRef<HTMLButtonElement>(null);
  const editorHeading = useRef<HTMLParagraphElement>(null);
  const restoreFocus = useRef(false);
  const editing = draft !== undefined;
  useEffect(() => {
    if (editing) editorHeading.current?.focus();
    else if (restoreFocus.current) {
      restoreFocus.current = false;
      editButton.current?.focus();
    }
  }, [editing]);
  function closeEditor() {restoreFocus.current = true; setDraft(undefined);}
  const existing = groups.filter(group => selected.includes(group.id));
  if (draft === undefined) return <div className="song-group-editor">
    <div className="groups group-labels">{existing.length ? existing.map(group => <GroupBadge key={group.id} group={group} />) : <span className="muted">Sem grupo</span>}</div>
    <button ref={editButton} type="button" onClick={() => setDraft([...selected])}>Editar grupos</button>
  </div>;
  const visibleDraft = draft.filter(id => groups.some(group => group.id === id));
  return <div className="song-group-editor">
    <p ref={editorHeading} tabIndex={-1} className="muted">Editar associações</p>
    <GroupPicker groups={groups} selected={visibleDraft} onChange={setDraft} onCreate={onCreate} />
    <div className="controls"><button type="button" className="primary" onClick={() => {if (onSave(visibleDraft)) closeEditor();}}>Salvar associações</button>
      <button type="button" onClick={closeEditor}>Cancelar edição</button></div>
  </div>;
}

export function GroupManagement({groups, counts, onSave, onDelete}: {
  groups: readonly CustomGroup[]; counts: ReadonlyMap<string, number>; onSave: SaveGroup; onDelete: (id: string) => boolean;
}) {
  const [editor, setEditor] = useState<'new' | CustomGroup>();
  const [deleting, setDeleting] = useState<CustomGroup>();
  const [feedback, setFeedback] = useState('');
  const newButton = useRef<HTMLButtonElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (!editor && !deleting && restoreFocus.current) {
      restoreFocus.current = false;
      if (trigger.current?.isConnected) trigger.current.focus();
      else newButton.current?.focus();
    } else if (deleting) confirmButton.current?.focus();
  }, [editor, deleting]);
  function closeActions() {
    restoreFocus.current = true;
    setEditor(undefined);
    setDeleting(undefined);
  }
  return <details className="disclosure group-management">
    <summary>Gerenciar grupos <span className="muted">({groups.length})</span></summary>
    <div className="group-management-content">
      {!editor && <button ref={newButton} type="button" onClick={event => {trigger.current = event.currentTarget; setEditor('new'); setDeleting(undefined); setFeedback('');}}>Novo grupo</button>}
      {editor && <GroupEditor key={editor === 'new' ? 'new' : editor.id} groups={groups} editing={editor === 'new' ? undefined : editor}
        onCancel={closeActions} onSave={group => {
          if (!onSave(group)) return false;
          setFeedback(editor === 'new' ? 'Grupo criado.' : 'Grupo atualizado.'); closeActions(); return true;
        }} />}
      {groups.length === 0 && <p className="muted">Nenhum grupo cadastrado. Seu repertório continua disponível.</p>}
      <ul className="group-management-list">{groups.map(group => <li key={group.id}>
        <div><GroupBadge group={group} /><span className="muted">{counts.get(group.id) ?? 0} música(s)</span></div>
        <div className="controls">
          <button type="button" aria-label={'Editar grupo ' + group.name} onClick={event => {trigger.current = event.currentTarget; setEditor(group); setDeleting(undefined); setFeedback('');}}>Editar</button>
          <button type="button" aria-label={'Excluir grupo ' + group.name} onClick={event => {trigger.current = event.currentTarget; setDeleting(group); setEditor(undefined); setFeedback('');}}>Excluir</button>
        </div>
        {deleting?.id === group.id && <div className="group-delete-confirm">
          <p>Excluir {group.name}? {counts.get(group.id) ?? 0} música(s) serão desassociadas. As músicas e o progresso permanecerão.</p>
          <div className="controls"><button ref={confirmButton} type="button" onClick={() => {
            if (onDelete(group.id)) {closeActions(); setFeedback('Grupo excluído.');}
            else setFeedback('Não foi possível excluir o grupo.');
          }}>Confirmar exclusão</button><button type="button" onClick={closeActions}>Cancelar exclusão</button></div>
        </div>}
      </li>)}</ul>
      {feedback && <p role="status">{feedback}</p>}
    </div>
  </details>;
}
