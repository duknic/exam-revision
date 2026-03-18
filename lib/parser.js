import { readFileSync } from 'fs';
import { createHash } from 'crypto';

// Matches lines that are ALL CAPS (with spaces, parens, slashes, hyphens)
const HEADER_RE = /^[A-Z][A-Z0-9\s\(\)\/\-\&\:\.]+$/;

export function parseNotes(filePath) {
  const raw = readFileSync(filePath, 'utf8');
  const lines = raw.split('\n');

  const sections = [];
  let currentHeader = null;
  let currentLines = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length > 4 && HEADER_RE.test(trimmed)) {
      if (currentHeader !== null) {
        sections.push({ header: currentHeader, text: currentLines.join('\n').trim() });
      }
      currentHeader = trimmed;
      currentLines = [];
    } else {
      currentLines.push(line);
    }
  }
  if (currentHeader) {
    sections.push({ header: currentHeader, text: currentLines.join('\n').trim() });
  }

  return groupIntoTopics(sections);
}

// Maps section headers to canonical topic names/IDs
// Add new mappings here when you add new major topics to your notes
//
// IMPORTANT: First match wins — order matters!
// More specific topics should come before general ones.
// If a section lands in the wrong topic, adjust ordering or keyword specificity.
const TOPIC_MAP = [
  { id: 'well-architected', name: 'Well-Architected Framework', keywords: ['WELL-ARCHITECTED', 'HIGH AVAILABILITY', 'FAULT TOLERANCE', 'RECOVERY POINT', 'RECOVERY TIME'] },
  { id: 'iam', name: 'IAM & Security', keywords: ['IAM', 'CLOUDSHELL', 'ORGANIZATIONS', 'CONTROL TOWER', 'KMS', 'SECRETS MANAGER', 'ACM', 'WAF', 'SHIELD', 'FIREWALL', 'INSPECTOR', 'GUARD', 'DETECTIVE', 'MACIE', 'SECURITY HUB', 'COGNITO', 'STS', 'SSO', 'IDENTITY'] },
  { id: 'vpc', name: 'VPC & Networking', keywords: ['VPC', 'SUBNET', 'ROUTE TABLE', 'NACL', 'SECURITY GROUP', 'NAT', 'TRANSIT', 'PRIVATELINK', 'ENDPOINT', 'DHCP', 'PEERING', 'DIRECT CONNECT', 'VPN', 'GLOBAL ACCELERATOR', 'CLOUDFRONT', 'ROUTE 53', 'ROUTE53'] },
  { id: 'ec2', name: 'EC2 & Compute', keywords: ['EC2', 'AMI', 'INSTANCE', 'ELASTIC COMPUTE', 'HIBERNATE', 'USER DATA', 'PLACEMENT GROUP', 'BASTION', 'SESSION MANAGER', 'INSTANCE CONNECT'] },
  { id: 'storage-ebs', name: 'EBS & EC2 Storage', keywords: ['EBS', 'ELASTIC BLOCK', 'BLOCK STORAGE', 'INSTANCE STORE', 'EFS', 'ELASTIC FILE'] },
  { id: 's3', name: 'S3 & Object Storage', keywords: ['S3', 'SIMPLE STORAGE', 'OBJECT STORAGE', 'GLACIER', 'LIFECYCLE', 'VERSIONING', 'REPLICATION', 'INTELLIGENT TIERING', 'TRANSFER ACCELERATION'] },
  { id: 'databases-rds', name: 'RDS & Relational Databases', keywords: ['RDS', 'RELATIONAL DATABASE', 'AURORA', 'MULTI-AZ', 'READ REPLICA'] },
  { id: 'databases-nosql', name: 'DynamoDB & NoSQL', keywords: ['DYNAMODB', 'DYNAMO', 'DDB', 'DOCUMENT DB', 'NEPTUNE', 'KEYSPACES', 'CASSANDRA', 'QLDB', 'TIMESTREAM', 'ELASTICACHE', 'MEMCACHED', 'REDIS'] },
  { id: 'serverless', name: 'Serverless & Lambda', keywords: ['LAMBDA', 'SERVERLESS', 'API GATEWAY', 'STEP FUNCTION', 'EVENT BRIDGE', 'EVENTBRIDGE'] },
  { id: 'messaging', name: 'SQS, SNS & Messaging', keywords: ['SQS', 'SNS', 'KINESIS', 'MQ', 'MESSAGING', 'QUEUE', 'NOTIFICATION'] },
  { id: 'load-balancing', name: 'Load Balancing', keywords: ['LOAD BALANCER', 'ELB', 'ALB', 'NLB', 'GATEWAY LOAD', 'CLB'] },
  { id: 'auto-scaling', name: 'Auto Scaling', keywords: ['AUTO SCALING', 'AUTO-SCALING', 'ASG', 'SCALING POLIC', 'LIFECYCLE HOOK', 'VPC LATTICE'] },
  { id: 'containers', name: 'Containers: ECS & EKS', keywords: ['ECS', 'EKS', 'CONTAINER', 'DOCKER', 'FARGATE', 'ECR', 'APP RUNNER', 'APP2CONTAINER', 'KUBERNETES'] },
  { id: 'monitoring', name: 'Monitoring & Observability', keywords: ['CLOUDWATCH', 'CLOUDTRAIL', 'X-RAY', 'HEALTH DASHBOARD', 'TRUSTED ADVISOR', 'CONFIG', 'SYSTEMS MANAGER'] },
  { id: 'migration', name: 'Migration & Transfer', keywords: ['MIGRATION', 'SNOW FAMILY', 'DATASYNC', 'TRANSFER FAMILY', 'BACKUP', 'DMS', 'DATABASE MIGRATION', 'SCHEMA CONVER', 'APPLICATION MIGRATION', 'APP2', 'SERVER MIGRATION'] },
  { id: 'storage-gateway', name: 'Storage Gateway', keywords: ['STORAGE GATEWAY', 'FILE GATEWAY', 'VOLUME GATEWAY', 'TAPE GATEWAY', 'LAKE FORMATION'] },
  { id: 'analytics', name: 'Big Data & Analytics', keywords: ['REDSHIFT', 'EMR', 'ELASTIC MAP', 'GLUE', 'ATHENA', 'QUICKSIGHT', 'OPEN SEARCH', 'BIG DATA', 'ANALYTICS'] },
  { id: 'ml', name: 'Machine Learning Services', keywords: ['SAGEMAKER', 'REKOGNITION', 'POLLY', 'TRANSLATE', 'LEX', 'CONNECT', 'COMPREHEND', 'FORECAST', 'KENDRA', 'TEXTRACT', 'PERSONALISE', 'TRANSCRIBE', 'FRAUD DETECTOR', 'MACHINE LEARNING'] },
  { id: 'deployment', name: 'Deployment & DevOps', keywords: ['CLOUDFORMATION', 'CDK', 'ELASTIC BEANSTALK', 'CODECOMMIT', 'CODEBUILD', 'CODEDEPLOY', 'CODEPIPELINE', 'SAM', 'OPS WORKS', 'AMPLIFY', 'APPSTREAM', 'WORKSPACES'] },
];

function groupIntoTopics(sections) {
  const topics = TOPIC_MAP.map(t => ({ ...t, sections: [], rawText: '' }));
  const unmatched = { id: 'other', name: 'Other AWS Services', keywords: [], sections: [], rawText: '' };

  for (const section of sections) {
    const header = section.header.toUpperCase();
    let matched = false;
    for (const topic of topics) {
      if (topic.keywords.some(kw => header.includes(kw))) {
        topic.sections.push(section);
        matched = true;
        break;
      }
    }
    if (!matched) unmatched.sections.push(section);
  }

  const all = [...topics, unmatched].filter(t => t.sections.length > 0);
  for (const t of all) {
    t.rawText = t.sections.map(s => `${s.header}\n${s.text}`).join('\n\n');
    t.contentHash = createHash('sha256').update(t.rawText).digest('hex').slice(0, 16);
    delete t.keywords; // don't need in output
  }
  return all;
}
