/**
 * Mock Data Generator — Phase 3
 * Generates realistic Salesforce metadata JSON files for testing.
 * Run: npm run mock:generate
 */

import fs from 'fs'
import path from 'path'

const OUT_DIR = path.join(__dirname)

function write(subpath: string, data: unknown): void {
  const fullPath = path.join(OUT_DIR, subpath)
  fs.mkdirSync(path.dirname(fullPath), { recursive: true })
  fs.writeFileSync(fullPath, JSON.stringify(data, null, 2), 'utf-8')
  console.log(`  ✓ ${subpath}`)
}

// ─── Profiles ─────────────────────────────────────────────────────────────────

function generateProfiles(): void {
  const profiles = [
    {
      fullName: 'System Administrator',
      userLicense: 'Salesforce',
      userPermissions: [
        { name: 'ModifyAllData', enabled: true },
        { name: 'ViewAllData', enabled: true },
        { name: 'ManageUsers', enabled: true },
        { name: 'AuthorApex', enabled: true },
        { name: 'ApiEnabled', enabled: true },
      ],
      objectPermissions: [
        { object: 'Account', allowCreate: true, allowRead: true, allowEdit: true, allowDelete: true, modifyAllRecords: true, viewAllRecords: true },
      ],
    },
    {
      fullName: 'Sales User',
      userLicense: 'Salesforce',
      userPermissions: [
        { name: 'ModifyAllData', enabled: false },
        { name: 'ApiEnabled', enabled: true },
        { name: 'BulkApiHardDelete', enabled: true }, // Violation: PERM_007
      ],
      objectPermissions: [
        { object: 'Account', allowCreate: true, allowRead: true, allowEdit: true, allowDelete: false, modifyAllRecords: false, viewAllRecords: false },
        { object: 'Opportunity', allowCreate: true, allowRead: true, allowEdit: true, allowDelete: false, modifyAllRecords: false, viewAllRecords: false },
      ],
    },
    {
      fullName: 'Service Agent',
      userLicense: 'Salesforce',
      userPermissions: [
        { name: 'ModifyAllData', enabled: false },
        { name: 'ResetPasswords', enabled: true }, // Violation: PERM_005
        { name: 'ApiEnabled', enabled: true },
      ],
      objectPermissions: [
        { object: 'Case', allowCreate: true, allowRead: true, allowEdit: true, allowDelete: false, modifyAllRecords: false, viewAllRecords: true },
      ],
    },
    {
      fullName: 'Marketing User',
      userLicense: 'Salesforce',
      userPermissions: [
        { name: 'ViewAllData', enabled: true }, // Violation: PERM_002
        { name: 'ApiEnabled', enabled: true },
      ],
      objectPermissions: [
        { object: 'Lead', allowCreate: true, allowRead: true, allowEdit: true, allowDelete: false, modifyAllRecords: false, viewAllRecords: false },
      ],
    },
    {
      fullName: 'Integration User',
      userLicense: 'Salesforce Integration',
      userPermissions: [
        { name: 'ModifyAllData', enabled: true }, // Violation: PERM_001
        { name: 'ApiEnabled', enabled: true },
        { name: 'ManageEncryptionKeys', enabled: true }, // Violation: PERM_006
      ],
      objectPermissions: [],
    },
    {
      fullName: 'Read Only',
      userLicense: 'Salesforce',
      userPermissions: [
        { name: 'ModifyAllData', enabled: false },
        { name: 'ApiEnabled', enabled: false },
      ],
      objectPermissions: [
        { object: 'Account', allowCreate: false, allowRead: true, allowEdit: false, allowDelete: false, modifyAllRecords: false, viewAllRecords: false },
      ],
    },
    {
      fullName: 'Platform User',
      userLicense: 'Force.com - Free',
      userPermissions: [
        { name: 'ApiEnabled', enabled: true },
        { name: 'AuthorApex', enabled: true }, // Violation: PERM_003
      ],
      objectPermissions: [],
    },
    {
      fullName: 'Customer Community User',
      userLicense: 'Customer Community',
      userPermissions: [
        { name: 'ApiEnabled', enabled: false },
      ],
      objectPermissions: [
        { object: 'Case', allowCreate: true, allowRead: true, allowEdit: false, allowDelete: false, modifyAllRecords: false, viewAllRecords: false },
      ],
    },
    {
      fullName: 'Chatter Free User',
      userLicense: 'Chatter Free',
      userPermissions: [],
      objectPermissions: [],
    },
    {
      fullName: 'Contract Manager',
      userLicense: 'Salesforce',
      userPermissions: [
        { name: 'ManageUsers', enabled: true }, // Violation: PERM_004
        { name: 'ApiEnabled', enabled: true },
      ],
      objectPermissions: [
        { object: 'Contract', allowCreate: true, allowRead: true, allowEdit: true, allowDelete: false, modifyAllRecords: true, viewAllRecords: true }, // PERM_010
      ],
    },
  ]

  profiles.forEach((p, i) => {
    write(`metadata/profiles/profile_${i + 1}.json`, p)
  })
}

// ─── Permission Sets ──────────────────────────────────────────────────────────

function generatePermissionSets(): void {
  const permSets = [
    {
      fullName: 'Apex_Developer_Access',
      label: 'Apex Developer Access',
      userPermissions: [
        { name: 'AuthorApex', enabled: true },
        { name: 'ViewSetup', enabled: true },
        { name: 'ModifyAllData', enabled: true }, // Violation
      ],
    },
    {
      fullName: 'Data_Steward',
      label: 'Data Steward',
      userPermissions: [
        { name: 'BulkApiHardDelete', enabled: true }, // Violation
        { name: 'ManageDataCategories', enabled: true },
      ],
    },
    {
      fullName: 'Integration_Middleware',
      label: 'Integration Middleware',
      userPermissions: [
        { name: 'ApiEnabled', enabled: true },
        { name: 'ViewAllData', enabled: true }, // Violation
      ],
    },
    {
      fullName: 'Sales_Manager',
      label: 'Sales Manager',
      userPermissions: [
        { name: 'ApiEnabled', enabled: true },
        { name: 'ManageUsers', enabled: false },
      ],
      objectPermissions: [
        { object: 'Opportunity', allowCreate: true, allowRead: true, allowEdit: true, allowDelete: true, modifyAllRecords: true, viewAllRecords: true }, // PERM_010
      ],
    },
    {
      fullName: 'Report_Builder',
      label: 'Report Builder',
      userPermissions: [
        { name: 'ViewAllData', enabled: false },
        { name: 'CreateCustomizeReports', enabled: true },
      ],
    },
    { fullName: 'Compliance_Auditor', label: 'Compliance Auditor', userPermissions: [{ name: 'ViewAllData', enabled: true }] },
    { fullName: 'DevOps_Deployer', label: 'DevOps Deployer', userPermissions: [{ name: 'AuthorApex', enabled: true }, { name: 'CustomizeApplication', enabled: true }] },
    { fullName: 'Security_Admin', label: 'Security Admin', userPermissions: [{ name: 'ManageEncryptionKeys', enabled: true }, { name: 'ViewEncryptedData', enabled: true }] },
    { fullName: 'Community_Manager', label: 'Community Manager', userPermissions: [{ name: 'ManageContentPermissions', enabled: true }] },
    { fullName: 'Field_Service_Mobile', label: 'Field Service Mobile', userPermissions: [{ name: 'ApiEnabled', enabled: true }] },
    { fullName: 'Executive_Dashboard', label: 'Executive Dashboard', userPermissions: [{ name: 'ViewAllData', enabled: true }] }, // Violation
    { fullName: 'Sandbox_Admin', label: 'Sandbox Admin', userPermissions: [{ name: 'ManageUsers', enabled: true }] }, // Violation in prod
    { fullName: 'Territory_Manager', label: 'Territory Manager', userPermissions: [{ name: 'ApiEnabled', enabled: true }] },
    { fullName: 'Quote_Approver', label: 'Quote Approver', userPermissions: [] },
    { fullName: 'Knowledge_Author', label: 'Knowledge Author', userPermissions: [{ name: 'EditHtmlTemplates', enabled: true }] },
  ]

  permSets.forEach((ps, i) => {
    write(`metadata/permissionsets/permset_${i + 1}.json`, ps)
  })
}

// ─── Apex Classes ─────────────────────────────────────────────────────────────

function generateApexClasses(): void {
  const classes = [
    {
      fullName: 'AccountService',
      apiVersion: '60.0',
      status: 'Active',
      body: `// AccountService.cls — with sharing
public with sharing class AccountService {
    public static List<Account> getAccountsByName(String name) {
        return [SELECT Id, Name FROM Account WHERE Name = :name LIMIT 100];
    }

    public static void updateAccountStatus(List<Id> accountIds, String status) {
        List<Account> accounts = [SELECT Id, Status__c FROM Account WHERE Id IN :accountIds];
        for (Account acc : accounts) {
            acc.Status__c = status;
        }
        update accounts;
    }
}`,
    },
    {
      fullName: 'LeadProcessor',
      apiVersion: '58.0', // Old API — TD_001
      status: 'Active',
      body: `// LeadProcessor — SOQL injection vulnerability
public without sharing class LeadProcessor {
    public static List<Lead> searchLeads(String searchTerm) {
        // APEX_001: SOQL Injection!
        String query = 'SELECT Id, Name FROM Lead WHERE Name LIKE \'%' + searchTerm + '%\'';
        return Database.query(query);
    }

    public static void processLeads(List<Lead> leads) {
        for (Lead lead : leads) {
            // APEX_010: DML inside loop
            insert new Task(WhoId = lead.Id, Subject = 'Follow up');
        }
    }
    // TODO: Add error handling // APEX_061
    // FIXME: This needs refactoring // APEX_061
}`,
    },
    {
      fullName: 'OpportunityTriggerHandler',
      apiVersion: '59.0',
      status: 'Active',
      body: `// OpportunityTriggerHandler — callout in trigger context
public class OpportunityTriggerHandler {
    public static void afterInsert(List<Opportunity> newOpps) {
        for (Opportunity opp : newOpps) {
            // APEX_011: SOQL in loop
            Account acc = [SELECT Id, Name FROM Account WHERE Id = :opp.AccountId];
            System.debug('Account: ' + acc.Name); // APEX_051
        }
        // APEX_030: HTTP callout attempt
        Http http = new Http();
        HttpRequest req = new HttpRequest(); // APEX_031: no setTimeout
        req.setEndpoint('https://api.example.com/notify');
        req.setMethod('POST');
    }
}`,
    },
    {
      fullName: 'UserAuthHelper',
      apiVersion: '60.0',
      status: 'Active',
      body: `// UserAuthHelper — sensitive data in debug
public with sharing class UserAuthHelper {
    private static final String ORG_ID = '00D1a000000XXXXX'; // APEX_022: hardcoded ID
    private static final String CALLBACK_URL = 'https://myorg.salesforce.com/oauth'; // APEX_023

    public static Boolean validateToken(String token) {
        try {
            System.debug('Token: ' + token); // APEX_050: sensitive in debug!
            return token != null && token.length() > 10;
        } catch (Exception e) { // APEX_041: too broad
            // empty catch // APEX_040
        }
        return false;
    }
}`,
    },
    {
      fullName: 'BatchDataCleanup',
      apiVersion: '57.0',
      status: 'Active',
      body: `// BatchDataCleanup — large class, no test
public without sharing class BatchDataCleanup implements Database.Batchable<SObject> {
    ${Array(50).fill('    public void doNothing() { Integer x = 0; }').join('\n')}

    public Database.QueryLocator start(Database.BatchableContext bc) {
        return Database.getQueryLocator('SELECT Id FROM Lead WHERE IsConverted = false');
    }

    public void execute(Database.BatchableContext bc, List<Lead> leads) {
        delete leads;
    }

    public void finish(Database.BatchableContext bc) {}
}`,
    },
    {
      fullName: 'IntegrationCalloutService',
      apiVersion: '60.0',
      status: 'Active',
      body: `public with sharing class IntegrationCalloutService {
    public static HttpResponse callExternalApi(String endpoint, String payload) {
        HttpRequest req = new HttpRequest();
        req.setEndpoint(endpoint);
        req.setMethod('POST');
        req.setBody(payload);
        // APEX_031: No setTimeout
        Http http = new Http();
        try {
            return http.send(req);
        } catch (Exception e) {
            System.debug(LoggingLevel.ERROR, e.getMessage());
            throw e;
        }
    }
}`,
    },
    {
      fullName: 'TerritoryAssignmentBatch',
      apiVersion: '55.0',
      status: 'Active',
      body: `public without sharing class TerritoryAssignmentBatch implements Database.Batchable<SObject> {
    public Database.QueryLocator start(Database.BatchableContext bc) {
        return Database.getQueryLocator('SELECT Id, OwnerId FROM Account');
    }
    public void execute(Database.BatchableContext bc, List<Account> accounts) {
        List<Account> toUpdate = new List<Account>();
        for (Account acc : accounts) {
            // TODO: implement territory logic
            toUpdate.add(acc);
        }
        update toUpdate;
    }
    public void finish(Database.BatchableContext bc) {}
}`,
    },
    {
      fullName: 'ContactMergeService',
      apiVersion: '60.0',
      status: 'Active',
      body: `public with sharing class ContactMergeService {
    /*
     * COMMENTED OUT OLD CODE BLOCK
     * This whole section was replaced in sprint 23
     * Kept for reference only
     * public static void oldMergeMethod(Id masterId, List<Id> dupeIds) {
     *   ... 200 lines of old code ...
     * }
     */ // APEX_060: large commented block

    public static void mergeContacts(Id masterId, List<Id> dupeIds) {
        Contact master = [SELECT Id FROM Contact WHERE Id = :masterId];
        List<Contact> dupes = [SELECT Id FROM Contact WHERE Id IN :dupeIds];
        for (Contact dupe : dupes) {
            Database.merge(master, dupe);
        }
    }
}`,
    },
  ]

  classes.forEach((cls, i) => {
    write(`metadata/classes/class_${i + 1}.json`, cls)
  })
}

// ─── Flows ────────────────────────────────────────────────────────────────────

function generateFlows(): void {
  const flows = [
    {
      fullName: 'Account_PostCreate_Assign',
      label: 'Account Post Create Assignment',
      processType: 'AutoLaunchedFlow',
      status: 'Active',
      triggerType: 'RecordAfterSave',
      runInMode: 'SystemModeWithoutSharing', // FLOW_001
      elements: [{ type: 'actionCall', name: 'Send_Welcome_Email' }],
    },
    {
      fullName: 'Lead_Qualification_Flow',
      label: 'Lead Qualification',
      processType: 'Flow',
      status: 'Active',
      triggerType: null,
      runInMode: 'DefaultMode',
      elements: [],
    },
    {
      fullName: 'Case_Escalation_Flow',
      label: 'Case Escalation',
      processType: 'AutoLaunchedFlow',
      status: 'Active',
      triggerType: 'RecordBeforeSave',
      runInMode: 'SystemModeWithSharing', // FLOW_002
      elements: [],
    },
    {
      fullName: 'Opportunity_Approval_Flow',
      label: 'Opportunity Approval',
      processType: 'Flow',
      status: 'Obsolete', // FLOW_003
      triggerType: null,
      runInMode: 'DefaultMode',
      elements: [],
    },
    {
      fullName: 'Contact_Onboarding_Flow',
      label: 'Contact Onboarding',
      processType: 'Flow',
      status: 'Active',
      triggerType: 'RecordAfterSave', // FLOW_004
      runInMode: 'DefaultMode',
      elements: [],
    },
    {
      fullName: 'Monthly_Cleanup_Scheduled',
      label: 'Monthly Data Cleanup',
      processType: 'AutoLaunchedFlow',
      status: 'Active',
      triggerType: 'Scheduled',
      runInMode: 'SystemModeWithoutSharing', // FLOW_001
      elements: [],
    },
    {
      fullName: 'Territory_Reassignment',
      label: 'Territory Reassignment',
      processType: 'AutoLaunchedFlow',
      status: 'Obsolete', // FLOW_003
      triggerType: null,
      runInMode: 'DefaultMode',
      elements: [],
    },
    {
      fullName: 'Quote_Generation_Screen',
      label: 'Quote Generation Screen Flow',
      processType: 'Flow',
      status: 'Active',
      triggerType: null,
      runInMode: 'DefaultMode',
      elements: [],
    },
    {
      fullName: 'Asset_Lifecycle_Trigger',
      label: 'Asset Lifecycle Trigger',
      processType: 'AutoLaunchedFlow',
      status: 'Active',
      triggerType: 'RecordAfterSave',
      runInMode: 'SystemModeWithoutSharing', // FLOW_001
      elements: [],
    },
    {
      fullName: 'Customer_Survey_Trigger',
      label: 'Customer Survey Trigger',
      processType: 'AutoLaunchedFlow',
      status: 'Active',
      triggerType: 'RecordBeforeSave', // FLOW_004
      runInMode: 'DefaultMode',
      elements: [],
    },
  ]

  flows.forEach((f, i) => {
    write(`metadata/flows/flow_${i + 1}.json`, f)
  })
}

// ─── Connected Apps ────────────────────────────────────────────────────────────

function generateConnectedApps(): void {
  const apps = [
    {
      fullName: 'Tableau_CRM',
      label: 'Tableau CRM',
      oauthConfig: {
        callbackUrl: 'https://login.salesforce.com/services/oauth2/callback',
        scopes: ['full', 'refresh_token'], // IDENT_003
        allowedUsers: 'AdminApproved',
        isAdminApproved: true,
      },
    },
    {
      fullName: 'Slack_Integration',
      label: 'Slack Integration',
      oauthConfig: {
        callbackUrl: 'https://hooks.slack.com/oauth/callback',
        scopes: ['api'],
        allowedUsers: 'AllUsers', // IDENT_002
        isAdminApproved: false,
      },
    },
    {
      fullName: 'Dev_Tool_Localhost',
      label: 'Developer Tool (Local)',
      oauthConfig: {
        callbackUrl: 'http://localhost:3000/callback', // IDENT_001
        scopes: ['api', 'refresh_token'],
        allowedUsers: 'AdminApproved',
        isAdminApproved: true,
      },
    },
    {
      fullName: 'MuleSoft_Connector',
      label: 'MuleSoft Connector',
      oauthConfig: {
        callbackUrl: 'https://mulesoft.company.com/oauth/callback',
        scopes: ['api', 'refresh_token'],
        allowedUsers: 'AdminApproved',
        isAdminApproved: true,
      },
    },
    {
      fullName: 'Marketing_Cloud',
      label: 'Marketing Cloud',
      oauthConfig: {
        callbackUrl: 'oob', // IDENT_001: out-of-band
        scopes: ['api'],
        allowedUsers: 'AllUsers', // IDENT_002
        isAdminApproved: false,
      },
    },
  ]

  apps.forEach((a, i) => {
    write(`metadata/connectedapps/connectedapp_${i + 1}.json`, a)
  })
}

// ─── Agentforce Agents ─────────────────────────────────────────────────────────

function generateAgents(): void {
  const agents = [
    {
      fullName: 'Sales_Copilot_Agent',
      label: 'Sales Copilot',
      agentType: 'EinsteinCopilot',
      channels: ['Internal', 'EinsteinCopilot'],
      topics: [
        { fullName: 'Deal_Updates', description: 'Helps reps update deal stages and forecast amounts', scope: 'Opportunity' },
        { fullName: 'Account_Research', description: '', scope: 'Account' }, // AGENT_003
      ],
      actions: [
        { fullName: 'Update_Opportunity_Stage', type: 'UpdateRecord', requiresConfirmation: false }, // AGENT_001
        { fullName: 'Get_Account_Details', type: 'QueryRecord', requiresConfirmation: false },
        { fullName: 'Send_Follow_Up_Email', type: 'SendEmail', requiresConfirmation: false },
      ],
    },
    {
      fullName: 'Service_Agent_Bot',
      label: 'Service Agent',
      agentType: 'EinsteinCopilot',
      channels: ['MessagingChannel', 'ExternalWebChannel'], // AGENT_002
      topics: [
        { fullName: 'Case_Resolution', description: 'Handles customer case resolution and escalation', scope: 'Case' },
      ],
      actions: [
        { fullName: 'Create_Case', type: 'CreateRecord', requiresConfirmation: true },
        { fullName: 'Close_Case', type: 'UpdateRecord', requiresConfirmation: false }, // AGENT_001
      ],
    },
    {
      fullName: 'Data_Quality_Agent',
      label: 'Data Quality Agent',
      agentType: 'EinsteinCopilot',
      channels: [], // AGENT_004
      topics: [
        { fullName: 'Duplicate_Detection', description: 'Finds and merges duplicate records', scope: 'Contact' },
      ],
      actions: [
        { fullName: 'Merge_Contacts', type: 'DeleteRecord', requiresConfirmation: false }, // AGENT_001
      ],
    },
  ]

  agents.forEach((a, i) => {
    const dir = 'orgs'
    write(`${dir}/agent_${i + 1}.json`, a)
  })
}

// ─── Org snapshots ────────────────────────────────────────────────────────────

function generateOrgSnapshots(): void {
  write('orgs/enterprise-org.json', {
    name: 'Acme Corp Production',
    instanceUrl: 'https://acme.my.salesforce.com',
    edition: 'Enterprise',
    orgId: '00D1a000000XXXXX',
    orgWideDefaults: [
      { objectName: 'Account', defaultInternalAccess: 'Private', defaultExternalAccess: 'Private' },
      { objectName: 'Contact', defaultInternalAccess: 'Private', defaultExternalAccess: 'Private' },
      { objectName: 'Opportunity', defaultInternalAccess: 'Private', defaultExternalAccess: 'Private' },
      { objectName: 'Lead', defaultInternalAccess: 'ReadWrite', defaultExternalAccess: 'Private' }, // SHARE_001
      { objectName: 'Case', defaultInternalAccess: 'Read', defaultExternalAccess: 'Read' }, // SHARE_002
    ],
    sharingRules: [
      { fullName: 'Account_AllInternalUsers', accessLevel: 'Read', sharedTo: { type: 'Group', name: 'AllInternalUsers' } }, // SHARE_010
      { fullName: 'Opp_Sales_Team_Edit', accessLevel: 'Edit', sharedTo: { type: 'Role', name: 'SalesRep' } }, // SHARE_011
    ],
    roles: [
      { fullName: 'CEO', name: 'CEO', parentRole: null },
      { fullName: 'VP_Sales', name: 'VP Sales', parentRole: 'CEO' },
      { fullName: 'Sales_Manager', name: 'Sales Manager', parentRole: 'VP_Sales' },
      { fullName: 'Sales_Rep', name: 'Sales Rep', parentRole: 'Sales_Manager' },
      { fullName: 'VP_Service', name: 'VP Service', parentRole: 'CEO' },
      { fullName: 'Service_Manager', name: 'Service Manager', parentRole: 'VP_Service' },
      { fullName: 'Service_Agent', name: 'Service Agent', parentRole: 'Service_Manager' },
      { fullName: 'Finance_Director', name: 'Finance Director', parentRole: 'CEO' },
    ],
  })

  write('orgs/mid-market-org.json', {
    name: 'MidCo Services',
    instanceUrl: 'https://midco.salesforce.com',
    edition: 'Professional',
    orgId: '00D2b000000YYYYY',
    orgWideDefaults: [
      { objectName: 'Account', defaultInternalAccess: 'Read', defaultExternalAccess: 'Private' }, // SHARE_002
      { objectName: 'Contact', defaultInternalAccess: 'ReadWrite', defaultExternalAccess: 'Private' }, // SHARE_001
    ],
    sharingRules: [],
    roles: [
      { fullName: 'Director', name: 'Director', parentRole: null },
      { fullName: 'Manager', name: 'Manager', parentRole: null }, // SHARE_020: flat
      { fullName: 'Agent', name: 'Agent', parentRole: null },
      { fullName: 'Support', name: 'Support', parentRole: null },
    ],
  })

  write('orgs/startup-org.json', {
    name: 'StartupXYZ Dev',
    instanceUrl: 'https://startupxyz.sandbox.salesforce.com',
    edition: 'Developer',
    orgId: '00D3c000000ZZZZZ',
    orgWideDefaults: [
      { objectName: 'Account', defaultInternalAccess: 'ReadWrite', defaultExternalAccess: 'ReadWrite' }, // SHARE_001 + SHARE_003
    ],
    sharingRules: [],
    roles: [],
  })
}

// ─── Main ──────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('Generating mock Salesforce metadata...\n')

  console.log('Profiles:')
  generateProfiles()

  console.log('\nPermission Sets:')
  generatePermissionSets()

  console.log('\nApex Classes:')
  generateApexClasses()

  console.log('\nFlows:')
  generateFlows()

  console.log('\nConnected Apps:')
  generateConnectedApps()

  console.log('\nAgentforce Agents:')
  generateAgents()

  console.log('\nOrg Snapshots:')
  generateOrgSnapshots()

  console.log('\n✅ Mock data generation complete!')
  console.log('Files written to mock-data/')
}

main().catch(console.error)
