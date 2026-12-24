import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/api/projects.js', () => ({
  fetchProjectScopeConfig: vi.fn(),
}));

import { fetchProjectScopeConfig } from '../../src/api/projects.js';
import { Projects } from '../../src/pages/Projects.jsx';
import { Templates } from '../../src/pages/Templates.jsx';

const templateTypes = [
  {
    id: 'application-config',
    code: 'application_config',
    name: 'Application Config',
    description: 'Runtime settings for application services.',
  },
  {
    id: 'database-config',
    code: 'database_config',
    name: 'Database Config',
    description: 'Database connectivity settings.',
  },
];

const baseTemplate = {
  id: 'tpl-app-prod',
  name: 'application-prod.yaml',
  description: 'Production application defaults.',
  templateType: templateTypes[0],
  format: 'yaml',
  version: 3,
  updatedAt: '2026-05-22T12:00:00Z',
  status: 'active',
  keysCount: 3,
  usedBy: 1,
  projects: ['AI Agent'],
  rawContent: 'serviceName: ai-agent\nport: 8080\nfeatureFlag: true',
  parsedContent: { serviceName: 'ai-agent', port: 8080, featureFlag: true },
  keys: [
    { key: 'serviceName', defaultValue: 'ai-agent' },
    { key: 'port', defaultValue: '8080' },
    { key: 'featureFlag', defaultValue: 'true' },
  ],
  keyConsistency: { consistent: true },
};

const warningTemplate = {
  id: 'tpl-db-prod',
  name: 'database-prod.yaml',
  description: 'Production database defaults.',
  templateType: templateTypes[1],
  format: 'yaml',
  version: 4,
  updatedAt: '2026-05-22T13:00:00Z',
  status: 'draft',
  keysCount: 2,
  usedBy: 1,
  projects: ['AI Agent'],
  rawContent: 'host: db.prod.internal\nport: 5432',
  parsedContent: { host: 'db.prod.internal', port: 5432 },
  keys: [
    { key: 'host', defaultValue: 'db.prod.internal' },
    { key: 'port', defaultValue: '5432' },
  ],
  keyConsistency: {
    consistent: false,
    baselineTemplateName: 'database-base.yaml',
    missingKeys: ['pool.maxSize'],
    extraKeys: ['legacyFlag'],
  },
};

const scopeSections = [
  {
    templateId: baseTemplate.id,
    templateName: baseTemplate.name,
    templateType: templateTypes[0],
    format: 'yaml',
    status: 'active',
    rawContent: baseTemplate.rawContent,
    parsedContent: baseTemplate.parsedContent,
    keyPaths: ['serviceName', 'port', 'featureFlag'],
    keys: baseTemplate.keys,
    priority: 100,
  },
  {
    templateId: warningTemplate.id,
    templateName: warningTemplate.name,
    templateType: templateTypes[1],
    format: 'yaml',
    status: 'draft',
    rawContent: warningTemplate.rawContent,
    parsedContent: warningTemplate.parsedContent,
    keyPaths: ['host', 'port'],
    keys: warningTemplate.keys,
    priority: 110,
  },
];

const factoryScope = {
  id: 'scope-prod',
  scopeId: 'scope-prod',
  siteId: 'site-us',
  siteCode: 'us-west-12',
  siteName: 'US-West-12',
  environmentId: 'env-prod',
  environmentCode: 'production',
  environmentName: 'Production',
  templateCount: 2,
  sections: scopeSections,
};

const project = {
  id: 'project-1',
  code: 'ai-agent',
  projectCode: 'ai-agent',
  name: 'AI Agent',
  projectName: 'AI Agent',
  owner: 'Platform Config Team',
  sites: ['US-West-12', 'EU-Central-2'],
  environments: ['Staging', 'Production'],
  templates: [baseTemplate.name, warningTemplate.name],
  templateSelections: [],
  missingTemplateTypes: [],
  overrides: ['port'],
  scopes: [factoryScope],
  summary: '2 environments / 2 template types',
};

const secondProject = {
  ...project,
  id: 'project-2',
  code: 'billing-api',
  projectCode: 'billing-api',
  name: 'Billing API',
  projectName: 'Billing API',
  templates: [],
  scopes: [],
};

function renderProjects(overrides = {}) {
  const props = {
    projects: [project, secondProject],
    setProjects: vi.fn(),
    templates: [baseTemplate, warningTemplate],
    setTemplates: vi.fn(),
    setNotification: vi.fn(),
    onOpenImpact: vi.fn(),
    onProposeChange: vi.fn(),
    canCreateProject: true,
    onCreateProject: vi.fn().mockResolvedValue({ ...secondProject, name: 'New Project' }),
    onCloneProject: vi.fn().mockResolvedValue({ ...project, id: 'clone-1', name: 'Clone Project' }),
    onUpdateProject: vi.fn().mockResolvedValue({ ...project, name: 'AI Agent Renamed' }),
    onDeleteProject: vi.fn().mockResolvedValue(undefined),
    onProposeProjectTemplates: vi.fn().mockResolvedValue(undefined),
    onAddProjectScope: vi.fn().mockResolvedValue(undefined),
    onRemoveProjectScope: vi.fn().mockResolvedValue(undefined),
    sites: [{ id: 'site-us', siteName: 'US-West-12' }, { id: 'site-eu', siteName: 'EU-Central-2' }],
    environments: [{ id: 'env-stage', envName: 'Staging' }, { id: 'env-prod', envName: 'Production' }],
    templateTypes,
    token: 'token',
    ...overrides,
  };
  render(<Projects {...props} />);
  return props;
}

function renderTemplates(overrides = {}) {
  const props = {
    templates: [baseTemplate, warningTemplate],
    setTemplates: vi.fn(),
    projects: [project, secondProject],
    setProjects: vi.fn(),
    templateTypes,
    onCreateTemplate: vi.fn().mockImplementation((payload) => Promise.resolve({
      ...baseTemplate,
      id: 'created-template',
      name: payload.name,
      rawContent: payload.rawContent,
      format: payload.format,
      templateType: templateTypes.find((type) => type.id === payload.templateTypeId),
    })),
    onUpdateTemplate: vi.fn().mockResolvedValue({ ...baseTemplate, name: 'updated-template' }),
    onDeleteTemplate: vi.fn().mockResolvedValue(undefined),
    setNotification: vi.fn(),
    onOpenImpact: vi.fn(),
    onProposeChange: vi.fn(),
    onFetchTemplateImpact: vi.fn().mockResolvedValue([
      {
        projectId: project.id,
        projectName: project.name,
        siteName: 'US-West-12',
        environmentName: 'Production',
        scopeId: 'scope-prod',
        keys: ['serviceName', 'port'],
      },
    ]),
    canCreateTemplate: true,
    token: 'token',
    ...overrides,
  };
  render(<Templates {...props} />);
  return props;
}

describe('Projects page coverage flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchProjectScopeConfig.mockResolvedValue({
      projectId: project.id,
      projectCode: project.code,
      projectName: project.name,
      scope: factoryScope,
      sections: scopeSections,
    });
  });

  it('walks project, factory, environment, scope details, and template modal states', async () => {
    renderProjects();

    expect(screen.getByText('Projects / Scope')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /AI Agent/i }));
    expect(screen.getByText('Factory List')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /US-West-12/i }));
    expect(screen.getByText('Environment List')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Production/i }));
    expect(await screen.findByText('Templates Used')).toBeInTheDocument();
    expect(screen.getAllByText('application-prod.yaml').length).toBeGreaterThan(0);
    expect(screen.getAllByText('database-prod.yaml').length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByText('application-prod.yaml')[0]);
    expect(screen.getAllByText('application-prod.yaml').length).toBeGreaterThan(0);
    expect(screen.getByText('Selected Scope')).toBeInTheDocument();
  });

  it('covers project loading, error, empty, and disabled create states', () => {
    const { rerender } = render(
      <Projects
        projects={[]}
        setProjects={vi.fn()}
        templates={[]}
        setTemplates={vi.fn()}
        loading
        error={null}
        canCreateProject={false}
      />,
    );
    expect(screen.getByText('Loading projects...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Project/i })).toBeDisabled();

    rerender(
      <Projects
        projects={[]}
        setProjects={vi.fn()}
        templates={[]}
        setTemplates={vi.fn()}
        loading={false}
        error="Could not load projects"
      />,
    );
    expect(screen.getByText('Could not load projects')).toBeInTheDocument();

    rerender(
      <Projects
        projects={[]}
        setProjects={vi.fn()}
        templates={[]}
        setTemplates={vi.fn()}
        loading={false}
        error={null}
      />,
    );
    expect(screen.getByText('No projects yet.')).toBeInTheDocument();
  });

  it('opens manage project modals and submits edit/add/delete actions', async () => {
    const props = renderProjects();

    fireEvent.click(screen.getAllByTitle('Edit name and code')[0]);
    expect(screen.getByText('Edit Project')).toBeInTheDocument();
    fireEvent.change(screen.getByDisplayValue('ai-agent'), { target: { value: 'ai-agent-v2' } });
    fireEvent.change(screen.getByDisplayValue('AI Agent'), { target: { value: 'AI Agent Renamed' } });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));
    await waitFor(() => expect(props.onUpdateProject).toHaveBeenCalledWith('project-1', {
      projectCode: 'ai-agent-v2',
      projectName: 'AI Agent Renamed',
    }));

    fireEvent.click(screen.getByRole('button', { name: /AI Agent/i }));
    fireEvent.click(screen.getByRole('button', { name: /US-West-12/i }));
    fireEvent.click(screen.getByTitle('Add factory + environment scope'));
    expect(screen.getByText('Add Scope')).toBeInTheDocument();
    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[0], { target: { value: 'site-eu' } });
    fireEvent.change(selects[1], { target: { value: 'env-stage' } });
    fireEvent.click(screen.getByRole('button', { name: /Add scope/i }));
    await waitFor(() => expect(props.onAddProjectScope).toHaveBeenCalledWith('project-1', {
      siteId: 'site-eu',
      environmentId: 'env-stage',
    }));
  });
});

describe('Templates page coverage flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filters templates, opens detail tabs, loads exact impact, and expands groups', async () => {
    const props = renderTemplates();

    expect(screen.getByText('Template Library')).toBeInTheDocument();
    fireEvent.click(screen.getAllByText('Database Config')[0]);
    expect(screen.getAllByText('database-prod.yaml').length).toBeGreaterThan(0);
    expect(screen.queryByText('application-prod.yaml')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('All Template Types'));
    fireEvent.change(screen.getByPlaceholderText(/Search templates by name/i), {
      target: { value: 'application' },
    });
    fireEvent.click(screen.getByText('application-prod.yaml'));

    expect(screen.getByText('Production application defaults.')).toBeInTheDocument();
    expect(screen.getByText('Raw fragment')).toBeInTheDocument();
    expect(screen.getByText('Detected values')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Impacted Files/i }));
    await waitFor(() => expect(props.onFetchTemplateImpact).toHaveBeenCalledWith('tpl-app-prod', 'token'));
    expect(await screen.findByText('Where this template is used')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /AI Agent/i }));
    expect(screen.getByText('Where this template is used')).toBeInTheDocument();
  });

  it('covers loading, error, empty, warning, and disabled management states', () => {
    const { rerender } = render(
      <Templates
        templates={[]}
        setTemplates={vi.fn()}
        projects={[]}
        setProjects={vi.fn()}
        templateTypes={templateTypes}
        loading
        error={null}
        canCreateTemplate={false}
      />,
    );
    expect(screen.getByText('Loading templates...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Template/i })).toBeDisabled();

    rerender(
      <Templates
        templates={[]}
        setTemplates={vi.fn()}
        projects={[]}
        setProjects={vi.fn()}
        templateTypes={templateTypes}
        loading={false}
        error="Could not load templates"
      />,
    );
    expect(screen.getByText('Could not load templates')).toBeInTheDocument();

    rerender(
      <Templates
        templates={[warningTemplate]}
        setTemplates={vi.fn()}
        projects={[]}
        setProjects={vi.fn()}
        templateTypes={templateTypes}
        templateTypesError="Template type API unavailable"
      />,
    );
    expect(screen.getByText('Template type API unavailable')).toBeInTheDocument();
    expect(screen.getByText(/Key mismatch vs database-base.yaml/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Search templates by name/i), {
      target: { value: 'missing template' },
    });
    expect(screen.getByText('No template fragments match the current search.')).toBeInTheDocument();
  });

  it('creates, edits, deletes, and applies templates through modal flows', async () => {
    const props = renderTemplates();

    fireEvent.click(screen.getByRole('button', { name: /Create Template/i }));
    expect(screen.getByRole('heading', { name: 'Create Template' })).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Template name/i), { target: { value: 'new-app.yaml' } });
    fireEvent.click(screen.getAllByRole('button', { name: /^Create template$/i }).at(-1));
    await waitFor(() => expect(props.onCreateTemplate).toHaveBeenCalled());

    fireEvent.click(screen.getByText('application-prod.yaml'));
    fireEvent.click(screen.getByRole('button', { name: /Edit Template/i }));
    expect(screen.getByText('Propose Template Change')).toBeInTheDocument();
    fireEvent.change(screen.getAllByPlaceholderText(/Template name/i).at(-1), { target: { value: 'application-prod-v2.yaml' } });
    fireEvent.click(screen.getByRole('button', { name: /Open change request/i }));
    expect(await screen.findByText(/Request template update/i)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Describe why this template change is needed/i), { target: { value: 'Increase production safety.' } });
    fireEvent.click(screen.getByRole('button', { name: /Open change request/i }));
    await waitFor(() => expect(props.onUpdateTemplate).toHaveBeenCalled());

    fireEvent.click(screen.getAllByText('application-prod.yaml')[0]);
    fireEvent.click(screen.getByRole('button', { name: /Delete/i }));
    expect(await screen.findByText(/Request template deletion/i)).toBeInTheDocument();
    expect(screen.getByText(/Delete requests are reviewed before they apply/i)).toBeInTheDocument();
  });
});
