/**
 * bake-questions.mjs
 *
 * Merges hardcoded MCQ/T/F/fill questions with flashcards extracted from the
 * notes file, and writes data/questions.json.
 *
 * Run: node bake-questions.mjs
 *
 * When you have an ANTHROPIC_API_KEY in future, use generate.js instead to
 * regenerate questions for any topics whose notes have changed.
 */

import { parseNotes } from './lib/parser.js';
import { extractFlashcards } from './lib/extract-flashcards.js';
import { writeFileSync } from 'fs';

// ─── Hardcoded questions (generated from AWS SAA-C03 knowledge) ───────────────
const QUESTIONS = {

  'well-architected': {
    multipleChoice: [
      {
        question: "Which pillar of the AWS Well-Architected Framework focuses on minimising the environmental impact of cloud workloads?",
        options: ["A. Cost Optimisation", "B. Performance Efficiency", "C. Sustainability", "D. Operational Excellence"],
        correct: 2,
        explanation: "The Sustainability pillar (added in 2021) focuses on reducing energy consumption, maximising utilisation, and minimising the total resources required for workloads."
      },
      {
        question: "A company's disaster recovery plan states they can lose at most 4 hours of data if their primary database fails. Which metric does this describe?",
        options: ["A. RTO (Recovery Time Objective)", "B. RPO (Recovery Point Objective)", "C. MTTR (Mean Time To Repair)", "D. Availability SLA"],
        correct: 1,
        explanation: "RPO (Recovery Point Objective) is the maximum acceptable amount of data loss measured in time. RTO is about how quickly the service must be restored."
      },
      {
        question: "A web application uses an Auto Scaling group across multiple AZs with a load balancer. If one AZ fails, the application continues with minimal disruption. Which design principle does this demonstrate?",
        options: ["A. Fault Tolerance", "B. High Availability", "C. Disaster Recovery", "D. Performance Efficiency"],
        correct: 1,
        explanation: "High Availability means systems are designed to minimise downtime using redundancy and failover (e.g., multi-AZ). Fault Tolerance means zero disruption even through failures — a higher bar."
      },
      {
        question: "Which AWS service provides a consistent process for measuring your architecture against AWS best practices and generating improvement recommendations?",
        options: ["A. AWS Trusted Advisor", "B. AWS Config", "C. AWS Well-Architected Tool", "D. AWS Inspector"],
        correct: 2,
        explanation: "The Well-Architected Tool provides a structured review process based on the six pillars, generates a report, and recommends improvements."
      },
      {
        question: "An architect is designing a system that must continue operating normally with zero user disruption even if an entire AWS Region fails. Which design principle applies?",
        options: ["A. High Availability using multiple AZs", "B. Fault Tolerance using multiple Regions", "C. Performance Efficiency using caching", "D. Cost Optimisation using Reserved Instances"],
        correct: 1,
        explanation: "Fault Tolerance means the system continues operating (100% uptime) even through component failures. Multi-Region architectures (e.g., Aurora Global Database) achieve this."
      },
      {
        question: "Which Well-Architected pillar is MOST concerned with ensuring your system only performs intended actions, with no unintended behaviour?",
        options: ["A. Reliability", "B. Operational Excellence", "C. Security", "D. Performance Efficiency"],
        correct: 2,
        explanation: "The Security pillar covers protecting data, systems, and assets, and ensuring the system behaves only as intended."
      },
      {
        question: "In AWS, AZ IDs (such as euw2-az1) differ from AZ names (such as eu-west-2a). Why are AZ IDs important in multi-account architectures?",
        options: [
          "A. AZ IDs determine the pricing of EC2 instances",
          "B. AZ IDs map to the same physical AZ across all AWS accounts, unlike AZ names which can vary",
          "C. AZ IDs are used only in GovCloud regions",
          "D. AZ names are consistent across accounts but AZ IDs are not"
        ],
        correct: 1,
        explanation: "AZ names like eu-west-2a can point to different physical AZs in different accounts. AZ IDs (e.g., euw2-az1) are canonical and always refer to the same physical location."
      },
      {
        question: "Which of the following is a key practice under the Operational Excellence pillar?",
        options: [
          "A. Using synchronous multi-AZ replication for databases",
          "B. Making frequent small changes rather than large infrequent deployments",
          "C. Encrypting all data at rest using AWS KMS",
          "D. Selecting the lowest cost EC2 instance for every workload"
        ],
        correct: 1,
        explanation: "Operational Excellence encourages small, frequent changes (e.g., CI/CD pipelines), using managed services, and treating operations as code."
      }
    ],
    trueFalse: [
      { statement: "The AWS Well-Architected Framework has five pillars.", answer: false, explanation: "It has six pillars: Operational Excellence, Security, Reliability, Performance Efficiency, Cost Optimisation, and Sustainability (added in 2021)." },
      { statement: "RPO (Recovery Point Objective) defines how quickly a service must be restored after a failure.", answer: false, explanation: "RTO defines recovery time. RPO defines the maximum acceptable data loss measured in time." },
      { statement: "Deploying across multiple Availability Zones primarily addresses High Availability.", answer: true, explanation: "Multi-AZ designs minimise downtime via redundancy and failover. Multi-Region designs address Fault Tolerance." },
      { statement: "The AWS Well-Architected Tool is a paid add-on service.", answer: false, explanation: "The Well-Architected Tool is free to use. You only pay for any remediation resources you create." },
      { statement: "Fault Tolerant systems are designed to achieve 100% uptime with zero user disruption even during failures.", answer: true, explanation: "Fault Tolerance is a higher standard than High Availability. HA minimises downtime; FT eliminates it." },
      { statement: "The Sustainability pillar focuses on reducing the cost of running workloads.", answer: false, explanation: "Sustainability focuses on minimising environmental impact and energy consumption. Cost Optimisation is a separate pillar." }
    ],
    fillBlank: [
      { sentence: "The ___ pillar of the Well-Architected Framework focuses on minimising environmental impact.", answer: "Sustainability", hint: "added in 2021" },
      { sentence: "___ is the maximum acceptable amount of data loss measured in time.", answer: "RPO", hint: "acronym" },
      { sentence: "___ defines how quickly a service must be restored after an outage.", answer: "RTO", hint: "acronym" },
      { sentence: "___ (e.g., euw2-az1) are canonical identifiers that always map to the same physical data centre regardless of AWS account, unlike AZ names which can differ per account.", answer: "AZ IDs", hint: "identifier type" },
      { sentence: "The AWS Well-Architected ___ conducts structured reviews across the six pillars and generates a prioritised improvement report for your architecture.", answer: "Tool", hint: "AWS service" },
      { sentence: "Multi-AZ architectures achieve ___ — minimising downtime through redundancy and failover — while Multi-Region architectures achieve Fault Tolerance.", answer: "High Availability", hint: "HA" }
    ]
  },

  'iam': {
    multipleChoice: [
      {
        question: "An IAM User has an explicit Allow for S3:GetObject in an identity-based policy, but an explicit Deny on the same action in a resource-based policy on the bucket. What is the effective permission?",
        options: ["A. Allow — identity-based policies take precedence", "B. Deny — explicit deny always wins", "C. Allow — resource-based policies only apply to cross-account access", "D. Deny — resource-based policies take precedence"],
        correct: 1,
        explanation: "Explicit Deny always overrides Explicit Allow regardless of where the policies are attached. The evaluation order is: Explicit Deny → Explicit Allow → Implicit Deny."
      },
      {
        question: "A company wants to allow an EC2 instance to read from an S3 bucket without storing credentials on the instance. What is the BEST approach?",
        options: ["A. Store access keys in the EC2 user data", "B. Attach an IAM Role to the EC2 instance via an Instance Profile", "C. Create an IAM User and store credentials in environment variables", "D. Use a resource-based policy on the S3 bucket with the EC2 IP"],
        correct: 1,
        explanation: "IAM Roles attached via Instance Profiles provide temporary, automatically rotating credentials to EC2 instances — the recommended approach that avoids long-term credentials."
      },
      {
        question: "Which IAM policy type is attached directly to an AWS resource (such as an S3 bucket) and specifies which principals can access it?",
        options: ["A. Inline policy", "B. Managed policy", "C. Resource-based policy", "D. Permission boundary"],
        correct: 2,
        explanation: "Resource-based policies are attached to resources and define which principals (users, roles, accounts) can perform actions on that resource. Useful for cross-account access."
      },
      {
        question: "A Lambda function needs access to a DynamoDB table. The function was created without an execution role. What will happen when the function tries to access DynamoDB?",
        options: ["A. Lambda will inherit permissions from the account root user", "B. Lambda will use the AWS default managed policy", "C. The request will fail — all IAM identities have zero permissions by default", "D. Lambda automatically creates a role with DynamoDB access"],
        correct: 2,
        explanation: "All IAM identities (including Lambda execution roles) have zero permissions by default. An explicit role with the required permissions must be attached."
      },
      {
        question: "What is the maximum duration for temporary credentials issued by AWS STS when assuming an IAM Role?",
        options: ["A. 1 hour", "B. 6 hours", "C. 12 hours", "D. 24 hours"],
        correct: 2,
        explanation: "STS temporary credentials can last between 15 minutes and 12 hours, depending on the role's maximum session duration setting."
      },
      {
        question: "A company needs to audit which IAM users have MFA enabled and when their credentials were last rotated. What is the MOST efficient way to get this information?",
        options: ["A. Run AWS Config rules across all IAM users", "B. Download an IAM Credential Report", "C. Query IAM using the CLI with list-users", "D. Enable CloudTrail and analyse the logs"],
        correct: 1,
        explanation: "IAM Credential Reports provide a downloadable CSV with user names, MFA status, access key ages, password rotation history, and more. They refresh every 4 hours."
      },
      {
        question: "What is the difference between an AWS Managed Policy and a Customer Managed Policy?",
        options: [
          "A. AWS Managed Policies can be modified; Customer Managed cannot",
          "B. Customer Managed Policies have an ARN; AWS Managed do not",
          "C. AWS Managed Policies are created and maintained by AWS; Customer Managed are created by the account owner",
          "D. They are identical in all ways except naming convention"
        ],
        correct: 2,
        explanation: "AWS Managed Policies are pre-built by AWS (no account ID in ARN). Customer Managed Policies are created and managed by you, giving more control and customisation."
      },
      {
        question: "An IAM User assumes an IAM Role. What happens to the user's original IAM User permissions while the role is active?",
        options: [
          "A. Both the user's permissions and the role's permissions are combined",
          "B. The user retains their permissions and gains the role's permissions too",
          "C. The user's original permissions are replaced by the role's permissions for the session",
          "D. The user's permissions are suspended until the role session expires"
        ],
        correct: 2,
        explanation: "When you assume a role, it's like wearing a different hat — you temporarily give up your IAM User permissions and operate with only the role's permissions for that session."
      }
    ],
    trueFalse: [
      { statement: "IAM Users have full administrator access by default when first created.", answer: false, explanation: "IAM Users have zero permissions by default. All permissions must be explicitly granted." },
      { statement: "IAM Groups can be nested inside other IAM Groups.", answer: false, explanation: "IAM Groups cannot be nested. Users belong to groups, but groups cannot contain other groups." },
      { statement: "IAM Roles use temporary credentials rather than long-term access keys.", answer: true, explanation: "IAM Roles use short-lived credentials issued by STS, lasting 15 minutes to 12 hours. This makes them more secure than long-term IAM User access keys." },
      { statement: "Customer Managed Policies have an ARN and can be reused across multiple IAM identities.", answer: true, explanation: "Managed policies (both AWS and Customer Managed) are standalone, reusable policies with ARNs that can be attached to multiple users, groups, or roles." },
      { statement: "Inline policies can be shared and reused across multiple IAM identities.", answer: false, explanation: "Inline policies are embedded directly in a single identity and cannot be reused. They are deleted when the identity is deleted." },
      { statement: "It is best practice to use the root user account for routine AWS administration tasks.", answer: false, explanation: "Root user should only be used for tasks that require it (e.g., account setup, billing). Always create IAM Users or Roles for day-to-day tasks and enable MFA on root." },
      { statement: "Service Control Policies (SCPs) restrict actions for the Management Account in AWS Organizations.", answer: false, explanation: "SCPs do NOT apply to the Management Account. They apply to all Member Accounts including their root users, but the Management Account is exempt." },
      { statement: "AWS Secrets Manager supports automatic rotation of credentials for RDS and Aurora databases.", answer: true, explanation: "Secrets Manager uses Lambda functions to automatically rotate credentials for supported services like RDS and Aurora, removing the need to manage credential lifecycles manually." },
      { statement: "KMS keys can be extracted from AWS KMS and used outside the service.", answer: false, explanation: "KMS keys NEVER leave the KMS service. Encryption and decryption operations happen inside KMS — you send plaintext or ciphertext to KMS, and it returns the result without exposing the key." },
      { statement: "ACM (AWS Certificate Manager) certificates can be directly attached to EC2 instances.", answer: false, explanation: "ACM certificates cannot be directly associated with EC2 instances. They integrate with ELB, CloudFront, and API Gateway only." },
      { statement: "Control Tower Preventative Controls use AWS Config rules to enforce compliance.", answer: false, explanation: "Preventative Controls use SCPs to PREVENT actions. Detective Controls use AWS Config rules to DETECT non-compliance and flag resources as COMPLIANT or NON_COMPLIANT." }
    ],
    fillBlank: [
      { sentence: "IAM ___ are long-term credentials composed of an Access Key ID and Secret Access Key, used for programmatic API access.", answer: "Access Keys", hint: "credential type" },
      { sentence: "The ___ policy on an IAM Role controls which principals are trusted to assume the role.", answer: "Trust", hint: "policy type" },
      { sentence: "EC2 ___ are required to pass IAM Roles into EC2 instances.", answer: "Instance Profiles", hint: "IAM construct" },
      { sentence: "IAM permissions are ___ denied by default — you must explicitly grant access.", answer: "implicitly", hint: "adverb" },
      { sentence: "IAM Credential Reports are regenerated at most every ___ hours.", answer: "four", hint: "number" },
      { sentence: "AWS ___ (STS) provides the temporary credentials used when assuming an IAM Role.", answer: "Security Token Service", hint: "service name" },
      { sentence: "AWS ___ are JSON policies applied to OUs or accounts in an Organisation to restrict which actions users and roles can perform.", answer: "SCPs", hint: "policy type acronym" },
      { sentence: "AWS Secrets Manager uses ___ functions to automatically rotate credentials for RDS and Aurora databases.", answer: "Lambda", hint: "AWS service" },
      { sentence: "KMS ___ Managed Keys give you full control including the ability to edit key policies, enable rotation, and schedule deletion.", answer: "Customer", hint: "key type" },
      { sentence: "Control Tower ___ Controls use SCPs to prevent actions; ___ Controls use Config rules to detect non-compliance.", answer: "Preventative / Detective", hint: "two control types" }
    ]
  },

  'vpc': {
    multipleChoice: [
      {
        question: "A security team needs to block a specific IP address from accessing all resources in a VPC subnet. Which AWS feature should they use?",
        options: ["A. Security Group deny rule", "B. Network ACL (NACL) deny rule", "C. Route table blackhole entry", "D. VPC Flow Logs filter"],
        correct: 1,
        explanation: "NACLs support explicit deny rules and are stateless subnet-level firewalls. Security Groups do not support deny rules — they only allow."
      },
      {
        question: "An EC2 instance in a private subnet needs to download software updates from the internet but must not be directly reachable from the internet. What should you use?",
        options: ["A. Internet Gateway attached to the private subnet", "B. NAT Gateway in a public subnet with a route from the private subnet", "C. VPC Endpoint for the update service", "D. Elastic IP on the private instance"],
        correct: 1,
        explanation: "A NAT Gateway in a public subnet allows outbound internet traffic from private instances while preventing inbound connections. The private subnet's route table points to the NAT Gateway."
      },
      {
        question: "Company A and Company B have VPCs that need to communicate privately. Company A's VPC (10.0.0.0/16) is peered with Company B's VPC (172.16.0.0/16). Company B also wants Company A to access Company C's VPC (192.168.0.0/16) through the peering. Will this work?",
        options: [
          "A. Yes, VPC peering supports transitive routing by default",
          "B. No, VPC peering does not support transitive routing",
          "C. Yes, if Transit Gateway is enabled on the peering connection",
          "D. Yes, if route tables are updated in all three VPCs"
        ],
        correct: 1,
        explanation: "VPC Peering does not support transitive routing. Each pair of VPCs needs its own peering connection. For hub-and-spoke connectivity, use Transit Gateway instead."
      },
      {
        question: "A company wants to access S3 from EC2 instances without traffic leaving the AWS network and without incurring NAT Gateway data transfer costs. What is the BEST solution?",
        options: ["A. VPC Interface Endpoint for S3", "B. VPC Gateway Endpoint for S3", "C. AWS PrivateLink for S3", "D. Direct Connect to S3"],
        correct: 1,
        explanation: "VPC Gateway Endpoints for S3 and DynamoDB are free, route traffic privately within AWS, and are configured via route tables. Interface Endpoints cost money and are not necessary for S3."
      },
      {
        question: "What is the key difference between Security Groups and Network ACLs in a VPC?",
        options: [
          "A. Security Groups apply at the subnet level; NACLs apply at the instance level",
          "B. Security Groups are stateful; NACLs are stateless",
          "C. NACLs only support Allow rules; Security Groups support both Allow and Deny",
          "D. Security Groups evaluate rules in numbered order; NACLs evaluate all rules"
        ],
        correct: 1,
        explanation: "Security Groups are stateful (return traffic automatically allowed). NACLs are stateless (both inbound and outbound rules must be explicitly configured). NACLs support Deny; Security Groups do not."
      },
      {
        question: "An organisation has 50 VPCs across multiple accounts and needs them all to communicate with each other and share a central on-premises connection. What is the MOST scalable solution?",
        options: ["A. Create VPC peering connections between every pair of VPCs", "B. Use Transit Gateway as a hub", "C. Deploy a software VPN in each VPC", "D. Use VPC Endpoints between all VPCs"],
        correct: 1,
        explanation: "Transit Gateway acts as a central hub (hub-and-spoke model) connecting VPCs, accounts, and on-premises networks. Peering 50 VPCs would require 1,225 peering connections."
      },
      {
        question: "Which VPC component automatically assigns IP addresses to EC2 instances launched in a subnet?",
        options: ["A. Internet Gateway", "B. Route Table", "C. DHCP Option Set", "D. VPC Endpoint"],
        correct: 2,
        explanation: "DHCP Option Sets provide IP address configuration (DNS server, domain name, NTP server) to instances in a VPC automatically on launch."
      },
      {
        question: "A company uses an Interface VPC Endpoint to access an AWS service privately. What does this endpoint create in their VPC?",
        options: ["A. A new NAT Gateway", "B. An Elastic Network Interface (ENI) with a private IP", "C. A route table entry pointing to the service", "D. A peering connection to the service's VPC"],
        correct: 1,
        explanation: "Interface VPC Endpoints (powered by PrivateLink) create an ENI with a private IP in your subnet. Traffic to the AWS service flows through this ENI without leaving the AWS network."
      }
    ],
    trueFalse: [
      { statement: "Network ACLs (NACLs) are stateful — return traffic is automatically permitted.", answer: false, explanation: "NACLs are stateless. Both inbound and outbound rules must explicitly allow traffic. Security Groups are stateful." },
      { statement: "Security Groups can have both Allow and Deny rules.", answer: false, explanation: "Security Groups only support Allow rules. All traffic not explicitly allowed is implicitly denied. Use NACLs for explicit Deny rules." },
      { statement: "VPC Peering supports transitive routing between three or more VPCs.", answer: false, explanation: "VPC Peering is non-transitive. For transitive connectivity, use Transit Gateway." },
      { statement: "VPC Gateway Endpoints for S3 and DynamoDB are free to use.", answer: true, explanation: "Gateway VPC Endpoints have no hourly or data processing charges. Interface Endpoints do have costs." },
      { statement: "A NAT Gateway provides bi-directional internet access for private subnet instances.", answer: false, explanation: "NAT Gateway only provides outbound internet access. It does not allow inbound connections from the internet to private instances." },
      { statement: "You can configure VPC Peering between VPCs in different AWS Regions.", answer: true, explanation: "Inter-region VPC Peering is supported. Traffic travels over the AWS global backbone, not the public internet." },
      { statement: "CloudFront supports both HTTP/HTTPS and TCP/UDP protocols for content delivery.", answer: false, explanation: "CloudFront is Layer 7 only — it supports HTTP and HTTPS traffic. For TCP/UDP (non-HTTP) use cases, use AWS Global Accelerator instead." },
      { statement: "When using CloudFront with a custom domain and HTTPS, the ACM certificate must be deployed in the us-east-1 region.", answer: true, explanation: "CloudFront is a global service and requires ACM certificates in us-east-1 regardless of where your origin is. Regional resources (like ALBs) require certs in their own region." },
      { statement: "AWS Global Accelerator provides two static Anycast IP addresses that route traffic to the nearest AWS edge location.", answer: true, explanation: "Global Accelerator assigns two static Anycast IPs. Requests route to the nearest edge location and then traverse the AWS global backbone to your application, reducing latency and packet loss." },
      { statement: "ElastiCache requires code changes in your application to utilise its caching benefits.", answer: true, explanation: "Elasticache requires your application code to explicitly read from and write to the cache. Unlike DAX (DynamoDB Accelerator) which is transparent, Elasticache requires refactoring." }
    ],
    fillBlank: [
      { sentence: "NACLs are ___ firewalls — both inbound and outbound rules must be explicitly defined.", answer: "stateless", hint: "firewall type" },
      { sentence: "Security Groups are ___, meaning return traffic is automatically allowed without explicit rules.", answer: "stateful", hint: "firewall type" },
      { sentence: "An ___ Gateway is required for a VPC subnet to have direct internet access.", answer: "Internet", hint: "gateway type" },
      { sentence: "VPC ___ allows private connectivity to AWS services and third-party services without traversing the internet.", answer: "PrivateLink", hint: "AWS feature" },
      { sentence: "___ Gateway acts as a central hub to connect multiple VPCs and on-premises networks.", answer: "Transit", hint: "gateway type" },
      { sentence: "A NAT ___ is a managed AWS service that allows private subnet instances to initiate outbound internet connections.", answer: "Gateway", hint: "component type" },
      { sentence: "CloudFront ___ Functions run at the edge on Viewer Request and Viewer Response phases only; ___ functions support all four phases and run for up to 10 seconds.", answer: "CF / Lambda@Edge", hint: "two edge function types" },
      { sentence: "AWS ___ Accelerator is used for TCP/UDP applications that need static IPs and global low-latency routing, unlike CloudFront which is HTTP/HTTPS only.", answer: "Global", hint: "service name" }
    ]
  },

  'ec2': {
    multipleChoice: [
      {
        question: "A company runs a batch processing workload that can be interrupted. They want to minimise costs. Which EC2 purchasing option is MOST appropriate?",
        options: ["A. On-Demand Instances", "B. Reserved Instances", "C. Spot Instances", "D. Dedicated Hosts"],
        correct: 2,
        explanation: "Spot Instances offer up to 90% discount over On-Demand. They can be interrupted with 2 minutes notice, making them ideal for fault-tolerant, interruptible batch workloads."
      },
      {
        question: "A company needs to run a database on EC2 that requires a specific software license tied to the number of physical CPU sockets. Which purchasing option meets this requirement?",
        options: ["A. Dedicated Instance", "B. Dedicated Host", "C. Reserved Instance", "D. On-Demand Instance with placement group"],
        correct: 1,
        explanation: "Dedicated Hosts give you visibility and control over the physical server, including socket and core counts. This allows BYOL (Bring Your Own License) for socket-based licensing."
      },
      {
        question: "An application running on EC2 needs to access its instance metadata (e.g., instance ID, IAM role name). What is the correct endpoint to use?",
        options: ["A. http://169.254.169.254/latest/meta-data/", "B. http://169.254.170.2/latest/meta-data/", "C. http://localhost:8080/ec2/meta-data/", "D. https://ec2.amazonaws.com/meta-data/"],
        correct: 0,
        explanation: "EC2 instance metadata is accessed via the link-local address 169.254.169.254. This is a well-known exam fact."
      },
      {
        question: "A company needs EC2 instances with the lowest possible network latency between them for an HPC workload. Which placement group type should they use?",
        options: ["A. Spread Placement Group", "B. Partition Placement Group", "C. Cluster Placement Group", "D. Regional Placement Group"],
        correct: 2,
        explanation: "Cluster Placement Groups pack instances close together in a single AZ, providing high bandwidth and low latency networking. Spread and Partition groups prioritise fault isolation over performance."
      },
      {
        question: "A company wants to reduce EC2 boot time for instances that need a warm OS environment. Which EC2 feature should they enable?",
        options: ["A. EC2 Fast Boot", "B. EC2 Hibernate", "C. EC2 User Data caching", "D. AMI pre-warming"],
        correct: 1,
        explanation: "EC2 Hibernate saves the in-memory state to the EBS root volume, so on restart the instance resumes from where it left off, with faster startup and preserved application state."
      },
      {
        question: "An administrator needs to connect to a private EC2 instance without a bastion host, without opening inbound SSH ports, and without managing SSH keys. Which AWS feature should they use?",
        options: ["A. EC2 Instance Connect", "B. AWS Systems Manager Session Manager", "C. Direct SSH via the internet", "D. AWS Direct Connect"],
        correct: 1,
        explanation: "Session Manager (part of AWS Systems Manager) provides secure shell access via the AWS console/CLI with no inbound ports, no bastion hosts, and no SSH keys. Full audit trail via CloudTrail."
      },
      {
        question: "Which EC2 instance type family is BEST suited for an in-memory database that requires the highest possible RAM-to-CPU ratio?",
        options: ["A. C-family (Compute Optimised)", "B. M-family (General Purpose)", "C. R-family (Memory Optimised)", "D. I-family (Storage Optimised)"],
        correct: 2,
        explanation: "R-family (and X-family) instances are Memory Optimised, designed for high-performance databases, in-memory caches, and real-time big data analytics."
      },
      {
        question: "An AMI created in eu-west-2 needs to be used to launch instances in us-east-1. What must be done first?",
        options: [
          "A. Nothing — AMIs are global resources",
          "B. Copy the AMI to the us-east-1 region",
          "C. Export the AMI to S3 and import it in us-east-1",
          "D. AMIs cannot be used across regions"
        ],
        correct: 1,
        explanation: "AMIs are regional resources. To use an AMI in another region, you must first copy it to that region using the Copy AMI feature."
      }
    ],
    trueFalse: [
      { statement: "EC2 key pairs are global resources and can be used in any AWS region.", answer: false, explanation: "EC2 key pairs are regional resources. A key pair created in eu-west-2 cannot be used directly in us-east-1." },
      { statement: "Spot Instances can be terminated by AWS with only 2 minutes notice.", answer: true, explanation: "AWS provides a 2-minute interruption notice via the instance metadata service before terminating a Spot Instance." },
      { statement: "Dedicated Hosts allow you to use your existing per-socket or per-core software licenses.", answer: true, explanation: "Dedicated Hosts provide visibility into physical server attributes (sockets, cores) needed for BYOL licensing." },
      { statement: "Cluster Placement Groups span multiple Availability Zones for fault tolerance.", answer: false, explanation: "Cluster Placement Groups are within a single AZ for maximum network performance. Spread and Partition groups can span AZs." },
      { statement: "EC2 User Data scripts are executed every time an instance is started.", answer: false, explanation: "By default, User Data runs only on the first boot of an instance. You can configure it to run on every boot, but the default is once." },
      { statement: "When you assume an IAM Role on an EC2 instance using an Instance Profile, the credentials are automatically rotated.", answer: true, explanation: "Instance Profile credentials are temporary and automatically rotated by the EC2 metadata service, making them more secure than static access keys." }
    ],
    fillBlank: [
      { sentence: "___ Placement Groups pack instances together in a single AZ for high network throughput and low latency.", answer: "Cluster", hint: "placement group type" },
      { sentence: "Spot Instances can be interrupted with ___ minutes notice via the instance metadata service.", answer: "two", hint: "number" },
      { sentence: "EC2 Instance ___ stores temporary data directly on the physical host and is lost when the instance stops or terminates.", answer: "Store", hint: "storage type" },
      { sentence: "A Dedicated ___ gives you visibility into the physical server and control over instance placement for licensing purposes.", answer: "Host", hint: "tenancy type" },
      { sentence: "EC2 ___ Data is a script or configuration that runs on first boot of an instance.", answer: "User", hint: "data type" },
      { sentence: "The EC2 instance metadata service is accessed at IP address ___.", answer: "169.254.169.254", hint: "IP address" }
    ]
  },

  'storage-ebs': {
    multipleChoice: [
      {
        question: "A database requires 64,000 IOPS with consistent sub-millisecond latency. Which EBS volume type should be used?",
        options: ["A. gp3", "B. st1", "C. io2 Block Express", "D. sc1"],
        correct: 2,
        explanation: "io2 Block Express supports up to 256,000 IOPS and sub-millisecond latency, making it ideal for the most demanding database workloads."
      },
      {
        question: "An application requires shared file storage accessible by multiple Linux EC2 instances across multiple AZs simultaneously. Which service should be used?",
        options: ["A. EBS gp3 with Multi-Attach", "B. Amazon EFS", "C. Amazon FSx for Windows File Server", "D. S3 with S3FS"],
        correct: 1,
        explanation: "Amazon EFS provides a managed NFS file system accessible by multiple EC2 instances across multiple AZs simultaneously. Multi-Attach EBS only works within a single AZ."
      },
      {
        question: "A developer terminates an EC2 instance and later discovers they need data that was stored on an Instance Store volume. What is the outcome?",
        options: [
          "A. The data can be recovered from automated backups",
          "B. The data is lost permanently",
          "C. The data persists and can be attached to a new instance",
          "D. The data is moved to S3 automatically"
        ],
        correct: 1,
        explanation: "Instance Store is ephemeral storage tied to the physical host. Data is lost when an instance is stopped, terminated, or fails. There is no way to recover it."
      },
      {
        question: "A company needs a high-performance shared file system for HPC workloads that processes data stored in S3. Which service is MOST appropriate?",
        options: ["A. EFS", "B. FSx for Windows File Server", "C. FSx for Lustre", "D. EBS Multi-Attach"],
        correct: 2,
        explanation: "FSx for Lustre is a high-performance file system for HPC, ML, and analytics. It natively integrates with S3, allowing you to process S3 data through the Lustre file system."
      },
      {
        question: "Which EBS volume type provides the BEST price-performance for general-purpose workloads with the ability to independently configure IOPS and throughput?",
        options: ["A. gp2", "B. gp3", "C. io1", "D. st1"],
        correct: 1,
        explanation: "gp3 is the latest generation general-purpose SSD. Unlike gp2 (where IOPS scales with size), gp3 lets you configure IOPS (up to 16,000) and throughput independently, at a lower base cost."
      },
      {
        question: "A company needs to share an EBS volume between two EC2 instances running a clustered database in the same AZ. Which EBS feature supports this?",
        options: ["A. EBS Snapshots", "B. EBS Multi-Attach with io1 or io2 volumes", "C. EBS gp3 with shared access enabled", "D. EBS replication"],
        correct: 1,
        explanation: "EBS Multi-Attach allows io1 or io2 volumes to be attached to up to 16 Nitro-based EC2 instances simultaneously within the same AZ."
      },
      {
        question: "An EBS volume is attached to an EC2 instance in eu-west-2a. The instance terminates. What happens to the EBS volume by default?",
        options: ["A. It is automatically deleted", "B. It is moved to S3", "C. It persists and can be reattached to another instance", "D. It is replicated to another AZ"],
        correct: 2,
        explanation: "By default, the root EBS volume is deleted on termination, but additional EBS volumes persist. You can change the root volume's DeleteOnTermination attribute to retain it."
      },
      {
        question: "What type of storage is BEST suited for a sequential read-heavy big data analytics workload that doesn't require high IOPS?",
        options: ["A. io2 (Provisioned IOPS SSD)", "B. gp3 (General Purpose SSD)", "C. st1 (Throughput Optimised HDD)", "D. sc1 (Cold HDD)"],
        correct: 2,
        explanation: "st1 (Throughput Optimised HDD) is optimised for large sequential read/write workloads like big data, data warehouses, and log processing. It offers high throughput at a lower cost than SSDs."
      }
    ],
    trueFalse: [
      { statement: "An EBS gp2 volume can be attached to multiple EC2 instances simultaneously.", answer: false, explanation: "Only io1/io2 volumes support Multi-Attach (up to 16 instances, same AZ). gp2/gp3 can only be attached to one instance at a time." },
      { statement: "Amazon EFS supports Windows EC2 instances using the SMB protocol.", answer: false, explanation: "EFS uses NFS and supports Linux-based instances only. For Windows, use FSx for Windows File Server which supports SMB." },
      { statement: "Instance Store data is lost when an EC2 instance is stopped or terminated.", answer: true, explanation: "Instance Store is ephemeral storage tied to the physical host. Data does not survive instance stop, termination, or hardware failure." },
      { statement: "gp3 EBS volumes allow you to independently configure IOPS without increasing volume size.", answer: true, explanation: "Unlike gp2 where IOPS scales with size (3 IOPS/GB), gp3 lets you configure IOPS (up to 16,000) and throughput independently of the volume size." },
      { statement: "EBS Snapshots are stored in Amazon EFS.", answer: false, explanation: "EBS Snapshots are stored in Amazon S3 (managed by AWS). They are incremental and only store changed blocks after the first snapshot." },
      { statement: "FSx for Lustre is designed for Windows-based file sharing workloads.", answer: false, explanation: "FSx for Lustre is a high-performance POSIX-compliant file system for Linux-based HPC, ML, and analytics. FSx for Windows File Server handles Windows SMB workloads." }
    ],
    fillBlank: [
      { sentence: "EBS ___ volumes provide the highest IOPS performance and support up to 256,000 IOPS for the most demanding databases.", answer: "io2 Block Express", hint: "volume type" },
      { sentence: "___ volumes are temporary storage physically attached to the EC2 host and are lost when the instance stops.", answer: "Instance Store", hint: "storage type" },
      { sentence: "Amazon EFS uses the ___ protocol for file sharing, supporting Linux EC2 instances across multiple AZs.", answer: "NFS", hint: "protocol" },
      { sentence: "EBS ___ allows io1 and io2 volumes to be attached to multiple EC2 instances in the same AZ simultaneously.", answer: "Multi-Attach", hint: "feature name" },
      { sentence: "FSx for ___ natively integrates with S3 and is designed for HPC, machine learning, and analytics workloads.", answer: "Lustre", hint: "file system name" },
      { sentence: "EBS ___ are incremental backups of EBS volumes stored in S3.", answer: "Snapshots", hint: "backup mechanism" }
    ]
  },

  's3': {
    multipleChoice: [
      {
        question: "A company stores log files in S3. Files are accessed frequently in the first 30 days, occasionally from days 31-90, and rarely after 90 days. They want to minimise storage costs automatically. Which approach is BEST?",
        options: ["A. Manually move files between storage classes each month", "B. Use S3 Intelligent-Tiering", "C. Configure S3 Lifecycle rules to transition objects", "D. Use S3 Standard for all files"],
        correct: 2,
        explanation: "S3 Lifecycle rules automatically transition objects between storage classes based on age. You could transition to Standard-IA at 30 days and Glacier at 90 days — minimising costs without manual effort."
      },
      {
        question: "A user needs to allow an external partner to upload a large file directly to a private S3 bucket for a limited time without giving them AWS credentials. What is the BEST approach?",
        options: [
          "A. Make the S3 bucket public temporarily",
          "B. Create an IAM User for the partner",
          "C. Generate a pre-signed URL with an expiry time",
          "D. Enable S3 Transfer Acceleration"
        ],
        correct: 2,
        explanation: "Pre-signed URLs grant temporary, time-limited access to a specific S3 object (GET or PUT) without sharing credentials. They expire automatically."
      },
      {
        question: "An object is uploaded to S3 but must not be deleted or overwritten for 7 years for compliance reasons. Which S3 feature enforces this?",
        options: ["A. S3 Versioning", "B. S3 MFA Delete", "C. S3 Object Lock in Compliance mode", "D. S3 Replication with delete protection"],
        correct: 2,
        explanation: "S3 Object Lock Compliance mode enforces a WORM (Write Once Read Many) policy. Even the root user cannot delete or overwrite the object until the retention period expires."
      },
      {
        question: "What is the maximum size of a single object that can be uploaded to Amazon S3?",
        options: ["A. 5 GB", "B. 100 GB", "C. 5 TB", "D. Unlimited"],
        correct: 2,
        explanation: "The maximum single object size in S3 is 5 TB. Objects larger than 5 GB must use Multipart Upload. Multipart Upload is recommended for objects larger than 100 MB."
      },
      {
        question: "A media company uploads large video files (>10 GB) to S3 from a studio in London to a bucket in eu-west-2. Uploads are slow due to internet congestion. Which feature will improve upload speed?",
        options: ["A. S3 Cross-Region Replication", "B. S3 Transfer Acceleration", "C. S3 Multipart Upload only", "D. CloudFront with S3 as origin"],
        correct: 1,
        explanation: "S3 Transfer Acceleration routes uploads through the nearest CloudFront edge location and then over the optimised AWS backbone to the bucket, improving speeds for long-distance uploads."
      },
      {
        question: "A company needs to replicate S3 objects from eu-west-2 to us-east-1 for disaster recovery. Versioning is enabled. Which feature should they use?",
        options: ["A. S3 Same-Region Replication (SRR)", "B. S3 Cross-Region Replication (CRR)", "C. S3 Lifecycle transition rules", "D. S3 Batch Operations"],
        correct: 1,
        explanation: "Cross-Region Replication (CRR) automatically replicates objects asynchronously to a bucket in a different region. Versioning must be enabled on both buckets."
      },
      {
        question: "Which S3 storage class is MOST cost-effective for archiving data that is rarely accessed and can tolerate retrieval times of several hours?",
        options: ["A. S3 Standard-IA", "B. S3 One Zone-IA", "C. S3 Glacier Flexible Retrieval", "D. S3 Glacier Instant Retrieval"],
        correct: 2,
        explanation: "Glacier Flexible Retrieval offers the lowest cost for archival storage with retrieval times of 1 minute to 12 hours (expedited, standard, bulk). Deep Archive is even cheaper for 12-48 hour retrievals."
      },
      {
        question: "Once S3 Versioning is enabled on a bucket, what happens if you try to disable it?",
        options: [
          "A. All previous versions are permanently deleted",
          "B. Versioning can be fully disabled and the bucket returns to unversioned state",
          "C. Versioning can only be suspended, not fully disabled",
          "D. The bucket must be recreated without versioning"
        ],
        correct: 2,
        explanation: "Once enabled, S3 Versioning can only be suspended (new objects won't be versioned), not completely disabled. Existing versions are retained."
      }
    ],
    trueFalse: [
      { statement: "S3 Standard-IA charges a retrieval fee per GB of data accessed.", answer: true, explanation: "Standard-IA has lower storage costs but charges a retrieval fee. It's cost-effective for infrequently accessed data where retrieval costs are predictable." },
      { statement: "The maximum file size for an S3 object is 100 MB.", answer: false, explanation: "The maximum S3 object size is 5 TB. Multipart Upload is recommended for files over 100 MB and required for files over 5 GB." },
      { statement: "Once S3 Versioning is enabled, it can only be suspended, not fully disabled.", answer: true, explanation: "Versioning is a one-way switch — you can suspend it, but not disable it completely once enabled." },
      { statement: "S3 Transfer Acceleration uses CloudFront edge locations to accelerate uploads.", answer: true, explanation: "Transfer Acceleration routes uploads to the nearest CloudFront edge location over the AWS global backbone, significantly improving speed for geographically distant uploads." },
      { statement: "S3 bucket names must be globally unique across all AWS accounts.", answer: true, explanation: "S3 bucket names form part of the global DNS namespace and must be globally unique across all accounts and regions." },
      { statement: "S3 Glacier Instant Retrieval provides millisecond access to archived data.", answer: true, explanation: "Unlike Glacier Flexible Retrieval (minutes to hours), Glacier Instant Retrieval provides millisecond access at a lower cost than Standard — ideal for once-per-quarter access patterns." }
    ],
    fillBlank: [
      { sentence: "S3 ___ Replication automatically copies objects to a bucket in a different AWS region.", answer: "Cross-Region", hint: "replication type" },
      { sentence: "S3 ___ automatically moves objects between storage classes based on changing access patterns without lifecycle rules.", answer: "Intelligent-Tiering", hint: "storage class" },
      { sentence: "The maximum size of a single S3 object is ___.", answer: "5 TB", hint: "size" },
      { sentence: "S3 ___ URLs provide temporary, time-limited access to private S3 objects without sharing credentials.", answer: "pre-signed", hint: "URL type" },
      { sentence: "S3 Object Lock ___ mode enforces WORM retention and cannot be overridden even by the root user.", answer: "Compliance", hint: "lock mode" },
      { sentence: "S3 Transfer ___ routes uploads via CloudFront edge locations to improve upload speed.", answer: "Acceleration", hint: "feature name" }
    ]
  },

  'databases-rds': {
    multipleChoice: [
      {
        question: "A company runs an RDS MySQL database in a Multi-AZ configuration. The primary instance fails. What happens?",
        options: [
          "A. Manual intervention is required to promote the standby",
          "B. RDS automatically fails over to the standby replica within 1-2 minutes, updating the DNS endpoint",
          "C. The application must reconnect to a new endpoint manually",
          "D. The standby becomes primary but with read-only access"
        ],
        correct: 1,
        explanation: "RDS Multi-AZ provides automatic failover by updating the DNS endpoint to point to the standby. Applications using the RDS endpoint will automatically reconnect to the new primary."
      },
      {
        question: "A company needs to scale read traffic for their RDS PostgreSQL database. They have 10 reporting services that query the database. What is the BEST approach?",
        options: ["A. Upgrade to a larger RDS instance", "B. Add RDS Read Replicas and direct read traffic to them", "C. Enable Multi-AZ to distribute read traffic", "D. Enable RDS Proxy for connection pooling"],
        correct: 1,
        explanation: "RDS Read Replicas handle read scaling. Up to 5 Read Replicas are supported (15 for Aurora). Multi-AZ standby does NOT serve read traffic — it's for failover only."
      },
      {
        question: "A company needs to add encryption to an existing unencrypted RDS database. What is the correct process?",
        options: [
          "A. Enable encryption directly on the running instance",
          "B. Enable encryption on the primary and it propagates to Read Replicas",
          "C. Take a snapshot, copy it with encryption enabled, restore from the encrypted snapshot",
          "D. Enable encryption through the AWS KMS console"
        ],
        correct: 2,
        explanation: "You cannot enable encryption on an existing unencrypted RDS instance. The process is: create snapshot → copy with encryption → restore from encrypted snapshot."
      },
      {
        question: "An application is experiencing connection timeouts due to thousands of short-lived database connections overwhelming RDS. Which AWS service helps address this?",
        options: ["A. ElastiCache", "B. RDS Read Replica", "C. RDS Proxy", "D. Multi-AZ Standby"],
        correct: 2,
        explanation: "RDS Proxy pools and shares database connections, reducing the load on RDS from serverless or microservice architectures that open many short-lived connections."
      },
      {
        question: "What is the maximum automated backup retention period for RDS?",
        options: ["A. 7 days", "B. 14 days", "C. 35 days", "D. 90 days"],
        correct: 2,
        explanation: "RDS automated backup retention can be configured from 0 (disabled) to 35 days. Manual snapshots are retained until explicitly deleted."
      },
      {
        question: "A company needs to migrate data from an on-premises Oracle database to Amazon Aurora PostgreSQL with minimal downtime. Which AWS service should they use?",
        options: [
          "A. AWS Snowball Edge",
          "B. AWS Database Migration Service (DMS) with Schema Conversion Tool (SCT)",
          "C. AWS DataSync",
          "D. S3 bucket transfer"
        ],
        correct: 1,
        explanation: "DMS handles the data migration with CDC (ongoing replication) for minimal downtime. SCT converts the Oracle schema to PostgreSQL syntax. Together they handle heterogeneous migrations."
      },
      {
        question: "An RDS Read Replica is used to serve read queries. The primary RDS instance fails. What must be done to use the Read Replica as the new primary?",
        options: [
          "A. It automatically becomes primary within 60 seconds",
          "B. It must be manually promoted to a standalone database",
          "C. Enable Multi-AZ on the Read Replica to trigger failover",
          "D. Update the application connection string to the read replica endpoint"
        ],
        correct: 1,
        explanation: "RDS Read Replicas do not automatically fail over. They must be manually promoted to standalone databases. For automatic failover, use Multi-AZ."
      },
      {
        question: "Which RDS feature allows you to use IAM credentials instead of database usernames and passwords for authentication?",
        options: ["A. RDS SSL/TLS enforcement", "B. RDS IAM Database Authentication", "C. RDS Parameter Groups", "D. Secrets Manager auto-rotation"],
        correct: 1,
        explanation: "RDS IAM Database Authentication allows IAM users and roles to authenticate to MySQL and PostgreSQL RDS instances using an auth token instead of a password."
      }
    ],
    trueFalse: [
      { statement: "The RDS Multi-AZ standby replica can serve read queries to reduce load on the primary.", answer: false, explanation: "Multi-AZ standby is for failover only — it cannot serve read traffic. Use Read Replicas for read scaling." },
      { statement: "RDS automated backups are stored in Amazon S3.", answer: true, explanation: "RDS automated backups are stored in S3 managed by AWS. They support point-in-time recovery within the retention window." },
      { statement: "You can enable encryption on an existing unencrypted RDS instance with a single setting change.", answer: false, explanation: "Encryption cannot be added to a running unencrypted instance. You must: snapshot → copy with encryption → restore." },
      { statement: "RDS Read Replicas can be promoted to standalone database instances.", answer: true, explanation: "A Read Replica can be promoted to become an independent standalone DB instance, useful for disaster recovery or major version upgrades." },
      { statement: "Amazon Aurora supports up to 15 Read Replicas.", answer: true, explanation: "Aurora supports up to 15 low-latency Aurora Replicas. Standard RDS supports up to 5 Read Replicas." },
      { statement: "RDS Multi-AZ uses asynchronous replication to the standby instance.", answer: false, explanation: "Multi-AZ uses synchronous replication to the standby, ensuring data durability. Read Replicas use asynchronous replication." }
    ],
    fillBlank: [
      { sentence: "RDS ___ provides a synchronous standby instance in a different AZ for automatic failover.", answer: "Multi-AZ", hint: "feature name" },
      { sentence: "RDS ___ are asynchronously replicated copies used for read scaling, supporting up to 5 replicas.", answer: "Read Replicas", hint: "feature name" },
      { sentence: "RDS automated backup retention can be configured from 0 to ___ days.", answer: "35", hint: "number" },
      { sentence: "___ Proxy pools database connections to reduce the overhead of short-lived connections from serverless applications.", answer: "RDS", hint: "service name" },
      { sentence: "RDS Read Replicas use ___ replication, so there may be a slight lag behind the primary.", answer: "asynchronous", hint: "replication type" },
      { sentence: "To encrypt an existing unencrypted RDS instance, you must create a ___, copy it with encryption, and restore.", answer: "snapshot", hint: "backup type" }
    ]
  },

  'databases-nosql': {
    multipleChoice: [
      {
        question: "An application needs a caching layer in front of DynamoDB to provide microsecond read latency. Which service should be used?",
        options: ["A. ElastiCache for Redis", "B. DynamoDB Accelerator (DAX)", "C. ElastiCache for Memcached", "D. CloudFront"],
        correct: 1,
        explanation: "DAX is a fully managed, in-memory cache specifically designed for DynamoDB, providing microsecond read latency. ElastiCache is for general-purpose caching, not DynamoDB-specific."
      },
      {
        question: "A DynamoDB table needs a secondary index that can be queried on any attribute, and it must be created after the table already exists. Which index type is appropriate?",
        options: [
          "A. Local Secondary Index (LSI)",
          "B. Primary Index",
          "C. Global Secondary Index (GSI)",
          "D. Composite Index"
        ],
        correct: 2,
        explanation: "GSIs can be created on any attribute at any time (even after table creation) and can have a different partition key. LSIs must be created at table creation and share the table's partition key."
      },
      {
        question: "A company needs a multi-region active-active DynamoDB setup where writes in any region are replicated globally. Which feature should they use?",
        options: ["A. DynamoDB Read Replicas", "B. DynamoDB Global Tables", "C. DynamoDB Cross-Region Backup", "D. DynamoDB Streams with Lambda"],
        correct: 1,
        explanation: "DynamoDB Global Tables provide fully managed, multi-region, multi-active replication. Data written in any region is replicated to all other regions automatically."
      },
      {
        question: "An application stores session data in ElastiCache. The team needs the cache to survive node failures and support complex data structures like sorted sets. Which ElastiCache engine should they use?",
        options: ["A. Memcached", "B. Redis", "C. DynamoDB", "D. RDS"],
        correct: 1,
        explanation: "Redis supports persistence, replication, Multi-AZ failover, and rich data structures (sorted sets, lists, pub/sub). Memcached is simpler, multi-threaded, but lacks persistence and rich data types."
      },
      {
        question: "DynamoDB TTL is enabled on a table with a TTL attribute. When the TTL timestamp expires on an item, what happens?",
        options: [
          "A. The item is immediately deleted at the exact expiry time",
          "B. The item is deleted within 48 hours of expiry",
          "C. The item is archived to S3 Glacier",
          "D. The item is moved to a DynamoDB backup table"
        ],
        correct: 1,
        explanation: "DynamoDB TTL deletes expired items within 48 hours (not immediately). During this window, expired items may still appear in reads. Deleted items appear in DynamoDB Streams for downstream processing."
      },
      {
        question: "A company has a DynamoDB table and needs to react to every item-level change in real time to trigger downstream processes. Which feature enables this?",
        options: ["A. DynamoDB Global Tables", "B. DynamoDB Streams", "C. DynamoDB TTL", "D. DynamoDB DAX"],
        correct: 1,
        explanation: "DynamoDB Streams captures a time-ordered sequence of item-level modifications. You can process these changes with Lambda for event-driven architectures."
      },
      {
        question: "Which database service is BEST suited for storing highly connected data such as social networks or fraud detection graphs?",
        options: ["A. DynamoDB", "B. Amazon DocumentDB", "C. Amazon Neptune", "D. Amazon Keyspaces"],
        correct: 2,
        explanation: "Amazon Neptune is a managed graph database optimised for querying highly connected data using Gremlin (property graph) or SPARQL (RDF). It's ideal for social networks, recommendation engines, and fraud detection."
      },
      {
        question: "How long does DynamoDB Point-in-Time Recovery (PITR) retain backups?",
        options: ["A. 7 days", "B. 14 days", "C. 35 days", "D. 90 days"],
        correct: 2,
        explanation: "DynamoDB PITR retains continuous backups for 35 days, allowing you to restore to any second within that window."
      }
    ],
    trueFalse: [
      { statement: "DynamoDB Local Secondary Indexes (LSIs) can be created after the table is created.", answer: false, explanation: "LSIs must be defined at table creation time and share the table's partition key. GSIs can be created at any time." },
      { statement: "DynamoDB provides single-digit millisecond read/write latency.", answer: true, explanation: "DynamoDB is designed for single-digit millisecond performance at any scale. DAX reduces this further to microseconds for reads." },
      { statement: "DynamoDB Global Tables require DynamoDB Streams to be enabled.", answer: true, explanation: "Global Tables uses DynamoDB Streams under the hood to replicate changes across regions. Streams must be enabled on each replica table." },
      { statement: "ElastiCache for Memcached supports data persistence and multi-AZ failover.", answer: false, explanation: "Memcached is a simple, volatile, multi-threaded cache with no persistence or replication. Redis supports persistence, Multi-AZ, and rich data types." },
      { statement: "DynamoDB TTL items are deleted immediately when their expiry timestamp is reached.", answer: false, explanation: "TTL deletion happens within 48 hours of expiry, not immediately. Expired items may still be readable until deletion occurs." },
      { statement: "Amazon Keyspaces is a managed service that is compatible with Apache Cassandra.", answer: true, explanation: "Amazon Keyspaces is a serverless, fully managed Cassandra-compatible database service." }
    ],
    fillBlank: [
      { sentence: "DynamoDB ___ provides microsecond read latency by caching DynamoDB responses in memory.", answer: "DAX", hint: "accelerator name" },
      { sentence: "DynamoDB ___ enable multi-region, multi-active replication for globally distributed applications.", answer: "Global Tables", hint: "feature name" },
      { sentence: "A DynamoDB ___ index can be added to a table after creation and can use any attribute as the partition key.", answer: "GSI", hint: "index type acronym" },
      { sentence: "DynamoDB ___ is a fully managed in-memory cache that sits transparently between your application and DynamoDB, reducing read latency from milliseconds to microseconds.", answer: "DAX", hint: "DynamoDB accelerator" },
      { sentence: "DynamoDB ___ (PITR) captures continuous backups and allows you to restore a table to any second within the previous 35 days.", answer: "Point-in-Time Recovery", hint: "backup feature" },
      { sentence: "DynamoDB ___ capture item-level changes in real time, enabling event-driven processing with Lambda.", answer: "Streams", hint: "feature name" }
    ]
  },

  'load-balancing': {
    multipleChoice: [
      {
        question: "A company runs a microservices application. Different services need to be routed based on the URL path (e.g., /api goes to one target group, /images to another). Which load balancer should they use?",
        options: ["A. Network Load Balancer (NLB)", "B. Classic Load Balancer (CLB)", "C. Application Load Balancer (ALB)", "D. Gateway Load Balancer (GLB)"],
        correct: 2,
        explanation: "ALB operates at Layer 7 and supports path-based, host-based, and header-based routing rules. NLB operates at Layer 4 and cannot inspect HTTP content."
      },
      {
        question: "A security company wants to deploy third-party firewall appliances inline to inspect all traffic entering a VPC. Which load balancer type supports this?",
        options: ["A. Application Load Balancer", "B. Network Load Balancer", "C. Gateway Load Balancer", "D. Classic Load Balancer"],
        correct: 2,
        explanation: "Gateway Load Balancer uses the GENEVE protocol to transparently forward traffic to third-party network appliances (firewalls, IDS/IPS) for inline inspection."
      },
      {
        question: "An application needs a load balancer with a static IP address that can be whitelisted by clients. Which load balancer provides this?",
        options: ["A. ALB with Elastic IP", "B. Network Load Balancer", "C. ALB with static allocation", "D. Classic Load Balancer"],
        correct: 1,
        explanation: "NLB provides one static IP address per AZ. This is important when clients need to whitelist specific IP addresses. ALB only has static DNS names, not static IPs."
      },
      {
        question: "An ALB needs to host multiple HTTPS applications on a single listener using different SSL certificates. Which feature enables this?",
        options: ["A. SSL offloading", "B. Certificate pinning", "C. Server Name Indication (SNI)", "D. Load balancer chaining"],
        correct: 2,
        explanation: "SNI allows ALB and NLB to serve multiple SSL certificates on a single listener by selecting the correct certificate based on the client's requested hostname."
      },
      {
        question: "An ALB target group deregisters an instance and needs to allow in-flight requests to complete before removing it. Which feature provides this?",
        options: ["A. Sticky sessions", "B. Cross-zone load balancing", "C. Connection draining / deregistration delay", "D. Health check grace period"],
        correct: 2,
        explanation: "Deregistration delay (connection draining) allows in-flight requests to complete before an instance is fully deregistered from the target group. Default is 300 seconds."
      },
      {
        question: "A stateful application needs users to consistently reach the same EC2 instance during their session. Which ALB feature achieves this?",
        options: ["A. Cross-zone load balancing", "B. Sticky sessions (session affinity)", "C. Path-based routing", "D. Health check tuning"],
        correct: 1,
        explanation: "Sticky sessions (session affinity) use a cookie to route a client to the same target for the duration of their session. ALB uses an application-controlled or duration-based cookie."
      },
      {
        question: "By default, an ALB with targets in three AZs receives traffic and distributes it only to targets in the same AZ as the load balancer node. Which feature ensures even distribution across all AZs?",
        options: ["A. Session affinity", "B. Path-based routing", "C. Cross-zone load balancing", "D. Multi-AZ registration"],
        correct: 2,
        explanation: "Cross-zone load balancing allows each load balancer node to distribute traffic evenly across all registered targets in all enabled AZs. It's enabled by default on ALBs."
      },
      {
        question: "Which of the following is a valid target type for an Application Load Balancer?",
        options: ["A. A DynamoDB table", "B. An RDS database", "C. A Lambda function", "D. An S3 bucket"],
        correct: 2,
        explanation: "ALB target types include: EC2 instances, IP addresses, Lambda functions, and ECS containers. NLB also supports Lambda since 2023."
      }
    ],
    trueFalse: [
      { statement: "Network Load Balancer operates at Layer 7 of the OSI model.", answer: false, explanation: "NLB operates at Layer 4 (Transport layer — TCP/UDP). ALB operates at Layer 7 (Application layer — HTTP/HTTPS)." },
      { statement: "Application Load Balancer can route traffic to Lambda functions.", answer: true, explanation: "ALB supports Lambda functions as targets, allowing serverless backends behind a load balancer." },
      { statement: "Classic Load Balancer is the recommended choice for new applications on AWS.", answer: false, explanation: "CLB is legacy. AWS recommends ALB for HTTP/HTTPS workloads and NLB for TCP/UDP/ultra-low latency workloads." },
      { statement: "Network Load Balancer provides one static IP address per enabled Availability Zone.", answer: true, explanation: "NLB provides static IPs per AZ, which are useful when clients need to whitelist fixed IP addresses." },
      { statement: "Application Load Balancer can route traffic based on HTTP request headers.", answer: true, explanation: "ALB listener rules support routing based on host headers, path patterns, HTTP headers, query strings, and source IP." },
      { statement: "Gateway Load Balancer uses the GENEVE protocol to forward traffic to network appliances.", answer: true, explanation: "GLB uses GENEVE encapsulation (port 6081) to transparently route traffic to virtual network appliances for inspection." }
    ],
    fillBlank: [
      { sentence: "ALB operates at Layer ___ of the OSI model and supports path and host-based routing.", answer: "7", hint: "OSI layer number" },
      { sentence: "NLB provides a ___ IP address per AZ, useful for clients that need to whitelist specific addresses.", answer: "static", hint: "IP type" },
      { sentence: "___ Load Balancer uses the GENEVE protocol to send traffic through inline security appliances.", answer: "Gateway", hint: "LB type" },
      { sentence: "ALB ___ routing directs requests to different target groups based on the URL path.", answer: "path-based", hint: "routing type" },
      { sentence: "___ sessions route a user to the same target instance throughout their session using a cookie.", answer: "Sticky", hint: "session feature" },
      { sentence: "___ load balancing distributes traffic evenly to targets across all AZs, not just the local AZ.", answer: "Cross-zone", hint: "feature name" }
    ]
  },

  'auto-scaling': {
    multipleChoice: [
      {
        question: "An ASG needs to maintain 70% average CPU utilisation across all instances. Which scaling policy type should be used?",
        options: ["A. Simple Scaling", "B. Step Scaling", "C. Target Tracking Scaling", "D. Scheduled Scaling"],
        correct: 2,
        explanation: "Target Tracking Scaling automatically adjusts capacity to maintain a specific metric value (e.g., 70% CPU). It's the simplest and most recommended scaling policy type."
      },
      {
        question: "A company knows their application always gets a traffic spike every weekday at 9am. What ASG scaling type is MOST appropriate to handle this predictably?",
        options: ["A. Target Tracking Scaling", "B. Step Scaling", "C. Scheduled Scaling", "D. Predictive Scaling"],
        correct: 2,
        explanation: "Scheduled Scaling pre-configures capacity changes at specific times (e.g., increase to 20 instances every Monday at 8:55am). Predictive Scaling uses ML for less predictable patterns."
      },
      {
        question: "An ASG uses launch configurations. The team wants to use multiple instance types and purchase options in the same group. What should they migrate to?",
        options: ["A. Multiple ASGs", "B. Launch Templates with mixed instances policy", "C. EC2 Fleet", "D. Spot Fleet"],
        correct: 1,
        explanation: "Launch Templates (not launch configurations) support versioning, mixed instance types, and mixed purchase options (On-Demand + Spot) in a single ASG."
      },
      {
        question: "An ASG instance fails an ELB health check. What does the ASG do by default?",
        options: [
          "A. Sends an alert but takes no action",
          "B. Terminates and replaces the unhealthy instance",
          "C. Stops the instance and waits for manual repair",
          "D. Drains connections and marks it as out of service"
        ],
        correct: 1,
        explanation: "When health check type is set to ELB, the ASG terminates instances that fail ELB health checks and launches replacement instances to maintain desired capacity."
      },
      {
        question: "A development team wants to run a custom validation script after an EC2 instance launches within an ASG before it starts serving traffic. Which feature enables this?",
        options: ["A. EC2 User Data", "B. ASG Lifecycle Hooks", "C. ASG Cooldown Period", "D. Launch Template version"],
        correct: 1,
        explanation: "Lifecycle Hooks pause an instance in a pending state (EC2_INSTANCE_LAUNCHING) allowing custom actions (scripts, SSM Run Command) before the instance enters service."
      },
      {
        question: "Which ASG termination policy terminates instances created from the oldest launch configuration or launch template first?",
        options: ["A. NewestInstance", "B. ClosestToNextInstanceHour", "C. Default (OldestLaunchConfiguration)", "D. OldestInstance"],
        correct: 2,
        explanation: "The default ASG termination policy first terminates instances using the oldest launch configuration/template, then the oldest instance. This helps keep the fleet on the latest config."
      },
      {
        question: "What is the purpose of a cooldown period in an ASG Simple Scaling policy?",
        options: [
          "A. It delays instance termination to allow graceful shutdown",
          "B. It prevents the ASG from launching or terminating additional instances for a set period after a scaling activity",
          "C. It reduces the cost by keeping instances running during low-traffic periods",
          "D. It determines how long an instance must be healthy before serving traffic"
        ],
        correct: 1,
        explanation: "The cooldown period (default 300 seconds) prevents the ASG from triggering additional scaling actions before the previous action's impact can be measured."
      },
      {
        question: "An ASG needs to keep a pool of pre-initialised instances ready to rapidly scale out without the typical boot time. Which feature enables this?",
        options: ["A. Launch Template pre-warming", "B. Warm Pools", "C. Lifecycle Hooks", "D. Scheduled Scaling"],
        correct: 1,
        explanation: "Warm Pools maintain a pool of pre-initialised, stopped or running instances that can quickly be added to the ASG on scale-out, reducing launch latency."
      }
    ],
    trueFalse: [
      { statement: "Launch Configurations support versioning and are preferred over Launch Templates.", answer: false, explanation: "Launch Templates support versioning, mixed instances, and Spot/On-Demand combinations. Launch Configurations are the older, less capable option." },
      { statement: "ASGs can scale based on custom Amazon CloudWatch metrics.", answer: true, explanation: "ASGs can use any CloudWatch metric (including custom metrics from applications) as the basis for scaling policies." },
      { statement: "Scheduled Scaling reacts to real-time load changes and scales accordingly.", answer: false, explanation: "Scheduled Scaling is proactive and time-based (e.g., 9am every Monday). Target Tracking and Step Scaling are reactive to real-time metrics." },
      { statement: "ASG Lifecycle Hooks can pause an instance in both the launching and terminating states.", answer: true, explanation: "Hooks can intercept at EC2_INSTANCE_LAUNCHING (for initialisation) and EC2_INSTANCE_TERMINATING (for cleanup), pausing the instance for custom actions." },
      { statement: "The default ASG termination policy terminates the newest instance first.", answer: false, explanation: "The default policy terminates the instance using the oldest launch configuration/template first, then the oldest instance (in the AZ with the most instances)." },
      { statement: "Predictive Scaling uses machine learning to forecast capacity and scale proactively.", answer: true, explanation: "Predictive Scaling analyses historical CloudWatch metrics to predict future demand and scales capacity in advance, combining well with reactive policies." }
    ],
    fillBlank: [
      { sentence: "___ Tracking scaling policies maintain a specific CloudWatch metric value, such as 70% CPU utilisation.", answer: "Target", hint: "policy type" },
      { sentence: "ASG ___ Hooks pause instance launch or termination to allow custom actions like script execution.", answer: "Lifecycle", hint: "feature name" },
      { sentence: "___ Scaling automatically adjusts capacity based on pre-configured time schedules.", answer: "Scheduled", hint: "scaling type" },
      { sentence: "Launch ___ are preferred over Launch Configurations as they support versioning and mixed instance types.", answer: "Templates", hint: "configuration object" },
      { sentence: "ASG ___ Checks replace instances that fail ELB or EC2 health checks automatically.", answer: "Health", hint: "check type" },
      { sentence: "___ Scaling uses machine learning to forecast load and provision capacity before demand arrives.", answer: "Predictive", hint: "scaling type" }
    ]
  },

  'containers': {
    multipleChoice: [
      {
        question: "A team wants to run containers on AWS without managing any EC2 instances or clusters. Which ECS launch type should they use?",
        options: ["A. EC2 launch type", "B. ECS Anywhere", "C. Fargate launch type", "D. EKS with managed node groups"],
        correct: 2,
        explanation: "Fargate is a serverless compute engine for containers. AWS manages the underlying infrastructure — you only define CPU/memory requirements in the task definition."
      },
      {
        question: "A company stores Docker images in Amazon ECR and needs to ensure images are scanned for vulnerabilities automatically on push. Which ECR feature enables this?",
        options: ["A. Image replication", "B. Lifecycle policies", "C. Image scanning on push", "D. Cross-region replication"],
        correct: 2,
        explanation: "ECR supports automatic image scanning on push (using basic or enhanced scanning with Inspector). It detects OS and programming language vulnerabilities in container images."
      },
      {
        question: "A company runs ECS tasks that need to read secrets from AWS Secrets Manager. How should the ECS tasks be granted access?",
        options: [
          "A. Embed credentials in the Docker image",
          "B. Assign an IAM Task Role to the ECS task definition",
          "C. Use the EC2 instance profile of the underlying host",
          "D. Store credentials in ECS environment variables"
        ],
        correct: 1,
        explanation: "ECS Task Roles assign IAM permissions directly to individual tasks. This is the recommended approach — it provides least-privilege access without sharing instance-level credentials."
      },
      {
        question: "A team uses Kubernetes for container orchestration and wants a managed service on AWS. Which service should they use?",
        options: ["A. ECS with EC2 launch type", "B. Amazon EKS", "C. AWS App Runner", "D. AWS Batch"],
        correct: 1,
        explanation: "Amazon EKS (Elastic Kubernetes Service) is a managed Kubernetes service. AWS manages the control plane and you run Kubernetes workloads on EC2 or Fargate nodes."
      },
      {
        question: "A startup wants to deploy a containerised web application directly from their GitHub repository without managing infrastructure or writing Kubernetes manifests. Which service is MOST appropriate?",
        options: ["A. Amazon ECS with Fargate", "B. Amazon EKS", "C. AWS App Runner", "D. Amazon ECR"],
        correct: 2,
        explanation: "AWS App Runner is a fully managed service that builds and runs containers directly from source code or container images. No infrastructure management, load balancers, or scaling configuration needed."
      },
      {
        question: "A company needs to run ECS workloads on their on-premises servers using the ECS API and console. Which feature enables this?",
        options: ["A. EKS Anywhere", "B. ECS on Fargate", "C. ECS Anywhere", "D. AWS Outposts"],
        correct: 2,
        explanation: "ECS Anywhere extends ECS to run container workloads on any infrastructure, including on-premises servers, using the ECS agent and SSM."
      },
      {
        question: "An ECS task definition specifies 2 vCPUs and 4 GB memory. The task is using the Fargate launch type. How does Fargate handle the underlying compute?",
        options: [
          "A. Fargate launches an EC2 instance that matches the spec",
          "B. Fargate provisions the exact compute resources specified, billed per second of use",
          "C. The task shares compute with other Fargate tasks on a shared host",
          "D. Fargate uses Spot pricing by default for cost efficiency"
        ],
        correct: 1,
        explanation: "Fargate provisions the exact CPU and memory specified in the task definition. You are billed per second for the vCPU and memory consumed. No shared host concerns."
      },
      {
        question: "A company wants to run an ECS service behind an ALB so that traffic is distributed across tasks. What must be configured in ECS?",
        options: [
          "A. A Fargate cluster with static IPs",
          "B. An ECS service with an ALB target group",
          "C. A task definition with a fixed port mapping",
          "D. ECS Anywhere with an NLB"
        ],
        correct: 1,
        explanation: "An ECS Service integrates with ALB target groups. ECS registers and deregisters tasks with the target group as they start and stop, enabling load-balanced traffic distribution."
      }
    ],
    trueFalse: [
      { statement: "ECS on Fargate requires you to provision and manage EC2 instances.", answer: false, explanation: "Fargate is serverless — AWS manages all the underlying compute infrastructure. You only define task CPU and memory requirements." },
      { statement: "Amazon EKS uses Kubernetes as its container orchestration platform.", answer: true, explanation: "EKS is a managed Kubernetes service. It runs standard upstream Kubernetes, so existing Kubernetes tools and manifests work without modification." },
      { statement: "ECR is a global service and image repositories are shared across all regions automatically.", answer: false, explanation: "ECR is regional. Repositories exist in a specific region. Cross-region replication must be configured explicitly." },
      { statement: "ECS tasks can have individual IAM roles to access AWS services with least-privilege permissions.", answer: true, explanation: "ECS Task Roles allow individual tasks to have specific IAM permissions, separate from the EC2 instance role — enabling fine-grained access control." },
      { statement: "AWS App Runner requires Kubernetes expertise to deploy containerised applications.", answer: false, explanation: "App Runner is fully managed and abstracts away all infrastructure. Developers just provide source code or a container image." },
      { statement: "ECS Anywhere enables ECS workloads to run on on-premises and edge infrastructure.", answer: true, explanation: "ECS Anywhere extends the ECS control plane to manage containers on any infrastructure by installing the ECS agent and SSM agent on the servers." }
    ],
    fillBlank: [
      { sentence: "ECS ___ is a serverless compute engine that removes the need to manage EC2 instances for containers.", answer: "Fargate", hint: "launch type" },
      { sentence: "An ECS ___ Definition specifies the container image, CPU, memory, port mappings, and IAM role for a task.", answer: "Task", hint: "ECS concept" },
      { sentence: "Amazon ___ is a managed Kubernetes service that runs the Kubernetes control plane on your behalf.", answer: "EKS", hint: "service acronym" },
      { sentence: "ECR image ___ automatically checks container images for OS and application vulnerabilities.", answer: "scanning", hint: "security feature" },
      { sentence: "AWS App ___ deploys containerised applications directly from source code or images without infrastructure management.", answer: "Runner", hint: "service name" },
      { sentence: "ECS ___ extends ECS container management to on-premises and edge servers.", answer: "Anywhere", hint: "deployment option" }
    ]
  },

  'monitoring': {
    multipleChoice: [
      {
        question: "A security team needs to know who made API calls to delete an S3 bucket last Tuesday, including the source IP. Which AWS service provides this information?",
        options: ["A. Amazon CloudWatch Logs", "B. AWS CloudTrail", "C. AWS Config", "D. VPC Flow Logs"],
        correct: 1,
        explanation: "CloudTrail records all AWS API calls (who, what, when, from where). It logs management events (control plane) and optionally data events. CloudWatch monitors metrics and logs."
      },
      {
        question: "A company needs to track compliance of their EC2 instances — specifically that all instances are using approved AMIs. Which service evaluates and reports on this continuously?",
        options: ["A. AWS CloudTrail", "B. Amazon Inspector", "C. AWS Config with Config Rules", "D. AWS Trusted Advisor"],
        correct: 2,
        explanation: "AWS Config records resource configuration history and evaluates configurations against Config Rules. It can continuously check that EC2 instances use approved AMIs and flag non-compliant ones."
      },
      {
        question: "An application team wants to trace a request as it flows through multiple microservices (Lambda → API Gateway → ECS → DynamoDB) to identify latency bottlenecks. Which service provides this?",
        options: ["A. CloudWatch Metrics", "B. CloudTrail", "C. AWS X-Ray", "D. VPC Flow Logs"],
        correct: 2,
        explanation: "AWS X-Ray provides distributed tracing and generates a service map showing request flows and latency across all services. It's designed for debugging microservice architectures."
      },
      {
        question: "A team needs to collect custom application metrics (e.g., queue depth, orders per minute) from EC2 instances and create alarms on them. Which approach is CORRECT?",
        options: [
          "A. Use CloudTrail to capture application events",
          "B. Install the CloudWatch Agent and publish custom metrics to CloudWatch",
          "C. Use AWS Config to evaluate custom metric thresholds",
          "D. Use VPC Flow Logs to track application traffic"
        ],
        correct: 1,
        explanation: "The CloudWatch Agent collects custom metrics and logs from EC2 instances (including OS-level metrics like memory and disk, not collected by default) and publishes them to CloudWatch."
      },
      {
        question: "By default, how long does CloudTrail retain event history in the console?",
        options: ["A. 30 days", "B. 90 days", "C. 180 days", "D. 365 days"],
        correct: 1,
        explanation: "CloudTrail provides 90 days of management event history in the console for free. For longer retention, create a Trail that delivers logs to S3 or CloudWatch Logs."
      },
      {
        question: "A security team needs to receive an email alert immediately whenever the AWS root user signs in to the console. Which combination of services achieves this?",
        options: [
          "A. Enable CloudTrail, then create a CloudWatch Alarms metric filter on root user sign-in events, and send to an SNS email subscription",
          "B. Configure GuardDuty with an SNS topic",
          "C. Enable AWS Config with a managed rule for root user activity",
          "D. Use EventBridge to poll IAM logs every 5 minutes"
        ],
        correct: 0,
        explanation: "CloudTrail logs all API calls including root sign-ins. A CloudWatch metric filter on the CloudTrail log group can detect root user activity and trigger a CloudWatch Alarm that sends an SNS email notification. This is an AWS-recommended security monitoring pattern."
      },
      {
        question: "A CloudWatch Alarm is in INSUFFICIENT_DATA state. What does this mean?",
        options: [
          "A. The metric threshold has been breached",
          "B. Not enough data has been collected yet to evaluate the alarm",
          "C. The alarm is disabled",
          "D. The metric does not exist"
        ],
        correct: 1,
        explanation: "INSUFFICIENT_DATA means the alarm has just started, the metric is unavailable, or not enough data points are available in the evaluation period to determine the alarm state."
      },
      {
        question: "Which AWS service provides cost optimisation recommendations, security checks, and service limit warnings based on your AWS environment?",
        options: ["A. AWS Config", "B. Amazon Inspector", "C. AWS Trusted Advisor", "D. AWS Security Hub"],
        correct: 2,
        explanation: "Trusted Advisor checks your environment across five categories: Cost Optimisation, Performance, Security, Fault Tolerance, and Service Limits, providing actionable recommendations."
      }
    ],
    trueFalse: [
      { statement: "CloudTrail and CloudWatch serve the same purpose and can be used interchangeably.", answer: false, explanation: "CloudTrail records API calls for auditing. CloudWatch monitors performance metrics and logs for operational insight. They are complementary, not interchangeable." },
      { statement: "AWS Config records configuration changes to AWS resources over time.", answer: true, explanation: "Config provides a detailed configuration history for AWS resources and can evaluate compliance against rules continuously." },
      { statement: "AWS Systems Manager Session Manager requires opening inbound SSH port 22 in security groups.", answer: false, explanation: "Session Manager works through the SSM agent communicating outbound over HTTPS. No inbound ports are needed on the EC2 instance." },
      { statement: "AWS X-Ray provides distributed tracing and a service map for microservice architectures.", answer: true, explanation: "X-Ray traces requests across services and generates a visual service map showing latency, error rates, and request flows." },
      { statement: "CloudTrail logs are stored for 90 days by default in the console.", answer: true, explanation: "CloudTrail Event History retains 90 days of management events for free in the console. Create a Trail to S3 for longer retention." },
      { statement: "CloudWatch Logs Insights allows you to query and analyse log data using a purpose-built query language.", answer: true, explanation: "CloudWatch Logs Insights provides an interactive query and visualisation tool for log analysis, useful for troubleshooting and operational analytics." },
      { statement: "By default, EC2 instances send RAM usage and swap space metrics to CloudWatch without any configuration.", answer: false, explanation: "By default, EC2 only sends CPU, disk I/O, and network metrics. RAM usage, swap space, and in-depth disk metrics require the CloudWatch Agent to be installed and configured." },
      { statement: "CloudTrail Data Events (e.g., S3 GetObject calls) are recorded by default in all accounts.", answer: false, explanation: "Management events are recorded by default. Data Events (high-volume object-level operations like S3 GetObject) must be manually enabled as they are not captured by default." },
      { statement: "AWS Config is a preventative service that blocks non-compliant resource changes before they occur.", answer: false, explanation: "AWS Config is reactive — it records configuration changes and evaluates compliance, but does NOT prevent changes. Remediation (via Systems Manager Automation) can fix issues after they occur." },
      { statement: "Amazon GuardDuty uses machine learning to detect anomalous and malicious behaviour in your AWS account.", answer: true, explanation: "GuardDuty analyses CloudTrail logs, VPC Flow Logs, and DNS query logs using ML and threat intelligence feeds to detect unusual activity like credential compromise or data exfiltration." },
      { statement: "AWS Managed Prometheus uses PromQL to query metrics and is primarily used for monitoring EKS clusters.", answer: true, explanation: "Amazon Managed Prometheus is a Prometheus-compatible service. If PromQL appears in an exam question, it is the key indicator. It is commonly used for EKS and Kubernetes monitoring at scale." }
    ],
    fillBlank: [
      { sentence: "___ records all AWS API calls made in your account, including who called them and from which IP.", answer: "CloudTrail", hint: "service name" },
      { sentence: "CloudWatch ___ monitor CloudWatch metrics and trigger actions (notifications, auto scaling) when thresholds are breached.", answer: "Alarms", hint: "feature name" },
      { sentence: "AWS ___ records and evaluates resource configurations against rules for compliance monitoring.", answer: "Config", hint: "service name" },
      { sentence: "___ provides distributed tracing and a service map to identify latency bottlenecks across microservices.", answer: "X-Ray", hint: "AWS service" },
      { sentence: "Systems Manager ___ Manager provides secure shell access to EC2 instances without SSH keys or open inbound ports.", answer: "Session", hint: "SSM feature" },
      { sentence: "The CloudWatch ___ collects custom metrics and OS-level metrics (memory, disk) from EC2 instances.", answer: "Agent", hint: "software component" },
      { sentence: "The four types of CloudWatch Insights are: Container, Application, Lambda, and ___.", answer: "Contributor", hint: "fourth insights type" },
      { sentence: "If an exam question mentions PromQL as a query language for metrics, the key indicator is AWS Managed ___.", answer: "Prometheus", hint: "service name" }
    ]
  },

  'migration': {
    multipleChoice: [
      {
        question: "A company needs to migrate 80 TB of data from their on-premises data centre to S3. The internet connection is 100 Mbps and is also needed for business operations. Which migration service is MOST appropriate?",
        options: ["A. AWS DataSync over the internet", "B. AWS Snowball Edge Storage Optimized", "C. S3 Transfer Acceleration", "D. AWS Direct Connect"],
        correct: 1,
        explanation: "Snowball Edge Storage Optimized holds up to 80 TB and is a physical device shipped by AWS. It avoids using the internet connection and is ideal for large data transfers where network bandwidth is limited."
      },
      {
        question: "A company is migrating from an on-premises Oracle database to Amazon Aurora PostgreSQL. They need schema conversion and ongoing data replication with minimal downtime. Which combination of services should they use?",
        options: [
          "A. AWS DataSync + S3",
          "B. AWS SCT + AWS DMS with CDC",
          "C. AWS Snowball + RDS restore",
          "D. AWS Application Migration Service + SCT"
        ],
        correct: 1,
        explanation: "SCT (Schema Conversion Tool) converts the Oracle schema to PostgreSQL. DMS migrates data and supports CDC (Change Data Capture) for ongoing replication, enabling cutover with minimal downtime."
      },
      {
        question: "A company wants to migrate petabytes of data (over 100 PB) from their on-premises data centre to AWS. Which Snow Family device is appropriate?",
        options: ["A. AWS Snowcone", "B. AWS Snowball Edge", "C. AWS Snowmobile", "D. AWS DataSync"],
        correct: 2,
        explanation: "Snowmobile is a 45-foot shipping container that can transfer up to 100 PB per trip. It's used for exabyte-scale migrations where even Snowball Edge would require too many devices."
      },
      {
        question: "A company needs to continuously sync on-premises NFS file shares to Amazon EFS on a schedule. Which service automates this?",
        options: ["A. AWS Storage Gateway File Gateway", "B. AWS DataSync", "C. AWS Transfer Family", "D. S3 Replication"],
        correct: 1,
        explanation: "AWS DataSync automates data transfer between on-premises storage (NFS, SMB, HDFS) and AWS storage services (S3, EFS, FSx). It supports scheduling and bandwidth throttling."
      },
      {
        question: "A company uses a legacy FTP server for partners to upload files. They want to migrate to AWS and have partners continue using SFTP without changing their workflow. Which service supports this?",
        options: ["A. AWS DataSync", "B. AWS Transfer Family", "C. AWS Snowcone", "D. AWS Storage Gateway"],
        correct: 1,
        explanation: "AWS Transfer Family provides fully managed SFTP, FTPS, and FTP endpoints that store files directly in S3 or EFS. Partners keep their existing SFTP workflow unchanged."
      },
      {
        question: "A company needs to perform a heterogeneous database migration from SQL Server to Amazon Aurora MySQL. Which AWS tool converts the database schema?",
        options: [
          "A. AWS DMS",
          "B. AWS SCT (Schema Conversion Tool)",
          "C. AWS Glue",
          "D. AWS DataSync"
        ],
        correct: 1,
        explanation: "AWS SCT automatically converts the source database schema and stored procedures to the target database format. DMS then migrates the actual data. SCT is required for heterogeneous migrations."
      },
      {
        question: "A company wants to lift-and-shift physical servers to AWS EC2 with minimal changes and minimal downtime. Which service is designed for this?",
        options: ["A. AWS DMS", "B. AWS Snowball Edge", "C. AWS Application Migration Service (MGN)", "D. AWS DataSync"],
        correct: 2,
        explanation: "AWS Application Migration Service (MGN) installs a replication agent on source servers (physical, virtual, or cloud) to continuously replicate their state to AWS. Cutover typically takes minutes, minimising downtime."
      },
      {
        question: "AWS DMS is performing an ongoing replication (CDC) from an on-premises database to RDS. The source database undergoes a schema change. What is the likely impact?",
        options: [
          "A. DMS automatically applies the schema change to the target",
          "B. DMS may stop the task — schema changes in CDC require careful management",
          "C. DMS applies the change with a 24-hour delay",
          "D. No impact — DMS handles all DDL changes automatically"
        ],
        correct: 1,
        explanation: "DMS CDC handles DML changes (INSERT/UPDATE/DELETE) well but DDL changes (ALTER TABLE, DROP) may require pausing, updating mappings, and restarting the replication task."
      }
    ],
    trueFalse: [
      { statement: "AWS DMS supports ongoing replication (CDC) after the initial data migration.", answer: true, explanation: "DMS can perform a full load migration and then switch to CDC (Change Data Capture) to keep the target in sync until cutover." },
      { statement: "AWS Snowmobile is appropriate for migrating terabytes of data.", answer: false, explanation: "Snowmobile is for exabyte or petabyte scale (up to 100 PB per truck). Snowball Edge is appropriate for terabyte-scale migrations." },
      { statement: "AWS SCT is required for homogeneous database migrations (e.g., MySQL to RDS MySQL).", answer: false, explanation: "SCT is only needed for heterogeneous migrations (different engines, e.g., Oracle to Aurora). Homogeneous migrations can use native tools or DMS alone." },
      { statement: "AWS DataSync requires an agent to transfer data from on-premises storage.", answer: true, explanation: "DataSync uses an agent installed on-premises (or on an EC2 instance) to connect to on-premises storage systems and transfer data to AWS." },
      { statement: "AWS Transfer Family stores uploaded files directly in EC2 instance storage.", answer: false, explanation: "Transfer Family stores files in Amazon S3 or Amazon EFS — not EC2 storage." },
      { statement: "AWS Snowball Edge can run EC2 instances and Lambda functions at the edge.", answer: true, explanation: "Snowball Edge Compute Optimized supports EC2-compatible compute and Lambda functions, enabling local processing before data is transferred to AWS." }
    ],
    fillBlank: [
      { sentence: "AWS ___ migrates databases with support for ongoing CDC replication to minimise cutover downtime.", answer: "DMS", hint: "service acronym" },
      { sentence: "AWS ___ is a 45-foot shipping container truck that transfers up to 100 PB per trip, used for exabyte-scale data centre migrations to AWS.", answer: "Snowmobile", hint: "Snow Family device" },
      { sentence: "The AWS ___ (SCT) automatically converts the source database schema and stored procedures to the target engine's format during heterogeneous migrations.", answer: "Schema Conversion Tool", hint: "tool name" },
      { sentence: "AWS Application Migration Service (MGN) installs a replication ___ on each source server to continuously replicate its disk state to AWS, enabling near-zero downtime cutover.", answer: "agent", hint: "software component" },
      { sentence: "AWS ___ transfers data online between on-premises storage (NFS, SMB) and AWS storage services on a schedule.", answer: "DataSync", hint: "service name" },
      { sentence: "AWS Transfer Family supports SFTP, FTPS, and ___ protocols for managed file transfer.", answer: "FTP", hint: "protocol" }
    ]
  },

  'storage-gateway': {
    multipleChoice: [
      {
        question: "A company wants to present on-premises applications with NFS and SMB access to files stored in Amazon S3. Which Storage Gateway type should they use?",
        options: ["A. Volume Gateway (Cached mode)", "B. Tape Gateway", "C. File Gateway", "D. Volume Gateway (Stored mode)"],
        correct: 2,
        explanation: "File Gateway presents NFS and SMB file shares to on-premises applications while transparently storing the files as S3 objects, with a local cache for frequently accessed data."
      },
      {
        question: "A company uses iSCSI-connected storage on-premises. They want primary data stored in S3 with a local cache of recently accessed data. Which Storage Gateway configuration should they use?",
        options: ["A. File Gateway", "B. Volume Gateway in Stored mode", "C. Volume Gateway in Cached mode", "D. Tape Gateway"],
        correct: 2,
        explanation: "Volume Gateway Cached mode stores primary data in S3 and caches frequently accessed data locally. Stored mode keeps all data locally and backs up asynchronously to S3."
      },
      {
        question: "A company wants to replace their physical tape backup infrastructure with a virtual tape library that archives to AWS without changing their existing backup software. Which service should they use?",
        options: ["A. AWS Backup", "B. Storage Gateway Tape Gateway", "C. S3 Glacier Direct", "D. File Gateway with Glacier lifecycle"],
        correct: 1,
        explanation: "Tape Gateway presents a Virtual Tape Library (VTL) to existing backup software (Veritas, Veeam, etc.). Tape data is stored in S3 and archived to Glacier, replacing physical tape infrastructure."
      },
      {
        question: "What is the difference between Volume Gateway Cached mode and Stored mode?",
        options: [
          "A. Cached: all data local, async backup to S3. Stored: primary in S3, cache local",
          "B. Cached: primary data in S3, local cache. Stored: all data on-premises, async backup to S3",
          "C. They are identical except Cached supports NFS and Stored supports iSCSI",
          "D. Cached: uses Glacier for archiving. Stored: uses S3 Standard"
        ],
        correct: 1,
        explanation: "Cached mode: primary in S3, recently accessed data cached locally (minimises on-premises storage). Stored mode: all data stored locally, async EBS snapshots backed up to S3."
      },
      {
        question: "A company has no hardware to run Storage Gateway but needs to use it immediately. What option does AWS provide?",
        options: ["A. Storage Gateway is software-only and always runs in AWS", "B. AWS provides a Storage Gateway Hardware Appliance", "C. Storage Gateway can only run on VMware ESXi", "D. Use AWS Outposts instead"],
        correct: 1,
        explanation: "AWS offers a Storage Gateway Hardware Appliance — a physical device you can order and deploy on-premises when you don't have virtualisation infrastructure."
      },
      {
        question: "AWS Lake Formation is used in conjunction with which AWS storage service to create and manage data lakes?",
        options: ["A. Amazon EFS", "B. Amazon S3", "C. Amazon EBS", "D. AWS Storage Gateway"],
        correct: 1,
        explanation: "Lake Formation simplifies building secure data lakes on Amazon S3. It provides centralised access control, data cataloguing, and data ingestion workflows on top of S3."
      },
      {
        question: "A company uses Storage Gateway File Gateway. Files are uploaded via NFS to the gateway. Where are they ultimately stored?",
        options: ["A. On the gateway's local EBS volumes", "B. In an Amazon EFS file system", "C. In an Amazon S3 bucket as objects", "D. In an Amazon EBS snapshot"],
        correct: 2,
        explanation: "File Gateway maps each file to an S3 object. Files written through NFS/SMB to the gateway are stored as S3 objects in your specified S3 bucket."
      },
      {
        question: "A company uploads files to a File Gateway NFS mount. Days later the team notices the local gateway disk is nearly full, but only recent files were accessed. What happens to older files that have not been accessed recently?",
        options: [
          "A. They are automatically deleted from S3 after the cache fills up",
          "B. They are moved to S3 Glacier for archival",
          "C. They are evicted from the local cache but remain safely stored in S3 and can still be accessed",
          "D. They become read-only until disk space is freed manually"
        ],
        correct: 2,
        explanation: "File Gateway maintains a local cache of recently accessed files. When the cache fills, infrequently accessed files are evicted from local storage but remain durably stored as S3 objects. Accessing them again transparently fetches from S3 and re-caches them."
      }
    ],
    trueFalse: [
      { statement: "Volume Gateway Cached mode stores primary data on-premises with a backup in S3.", answer: false, explanation: "Cached mode stores primary data in S3 and caches recently accessed data locally. Stored mode keeps all data on-premises." },
      { statement: "Tape Gateway replaces physical tape infrastructure with a Virtual Tape Library backed by S3 and Glacier.", answer: true, explanation: "Tape Gateway presents a VTL interface to existing backup software. Virtual tapes are stored in S3 and can be archived to Glacier." },
      { statement: "File Gateway uses the iSCSI protocol for on-premises file access.", answer: false, explanation: "File Gateway uses NFS (v3/v4.1) and SMB protocols. Volume Gateway uses iSCSI." },
      { statement: "Storage Gateway can be deployed as a physical hardware appliance from AWS.", answer: true, explanation: "AWS offers a Storage Gateway Hardware Appliance for customers who lack virtualisation infrastructure on-premises." },
      { statement: "Volume Gateway Stored mode keeps primary data in S3 and stores a cache locally.", answer: false, explanation: "That's Cached mode. Stored mode keeps all data on-premises and asynchronously backs it up to S3 as EBS snapshots." },
      { statement: "AWS Lake Formation is used to build and manage secure data lakes on Amazon S3.", answer: true, explanation: "Lake Formation simplifies creating data lakes on S3, providing data cataloguing, security, and governance." }
    ],
    fillBlank: [
      { sentence: "Storage Gateway ___ Gateway maps on-premises NFS/SMB files to S3 objects.", answer: "File", hint: "gateway type" },
      { sentence: "Volume Gateway ___ mode stores primary data in S3 with a local cache of recently accessed blocks.", answer: "Cached", hint: "volume mode" },
      { sentence: "Storage Gateway ___ Gateway presents a Virtual Tape Library (VTL) to backup software.", answer: "Tape", hint: "gateway type" },
      { sentence: "AWS Lake ___ simplifies building secure data lakes with centralised access control on top of S3.", answer: "Formation", hint: "service name suffix" },
      { sentence: "Volume Gateway ___ mode stores all data on-premises and asynchronously backs it up to S3 as EBS snapshots.", answer: "Stored", hint: "volume mode" },
      { sentence: "File Gateway uses ___ or SMB protocols for on-premises file access.", answer: "NFS", hint: "file protocol" }
    ]
  },

  'analytics': {
    multipleChoice: [
      {
        question: "A company needs to run SQL analytics on petabytes of structured data. They need columnar storage and integration with BI tools. Which service should they use?",
        options: ["A. Amazon RDS", "B. Amazon Redshift", "C. Amazon DynamoDB", "D. Amazon Athena"],
        correct: 1,
        explanation: "Amazon Redshift is a columnar data warehouse optimised for OLAP analytics and BI workloads. It supports petabyte-scale data, columnar compression, and integrates with tools like QuickSight and Tableau."
      },
      {
        question: "A data engineering team needs to run ad-hoc SQL queries against log files stored in S3 without loading the data into a database first. Which service is MOST appropriate?",
        options: ["A. Amazon Redshift", "B. Amazon EMR", "C. Amazon Athena", "D. AWS Glue"],
        correct: 2,
        explanation: "Athena is serverless and runs SQL queries directly on data in S3. You pay per query (per TB scanned). Using Parquet or ORC format significantly reduces costs."
      },
      {
        question: "A streaming application generates millions of events per second. The team needs to process this data in real time with SQL queries. Which service is MOST appropriate?",
        options: ["A. Kinesis Data Streams", "B. Kinesis Data Firehose", "C. Kinesis Data Analytics", "D. AWS Glue streaming"],
        correct: 2,
        explanation: "Kinesis Data Analytics (for Apache Flink) allows running SQL or Flink applications on streaming data from Kinesis Data Streams or Firehose in real time."
      },
      {
        question: "A company wants to deliver streaming data to S3, Redshift, and OpenSearch without writing consumer code. Which service provides managed stream delivery?",
        options: ["A. Kinesis Data Streams", "B. Kinesis Data Firehose", "C. Kinesis Data Analytics", "D. Amazon MSK"],
        correct: 1,
        explanation: "Kinesis Data Firehose is a fully managed delivery stream — no consumer code required. It buffers and delivers data to S3, Redshift, OpenSearch, and Splunk automatically."
      },
      {
        question: "A company runs Hadoop and Spark jobs for big data processing. They want a managed cluster service and want to minimise costs using Spot Instances. Which service fits?",
        options: ["A. AWS Glue", "B. Amazon Redshift", "C. Amazon EMR", "D. Amazon Athena"],
        correct: 2,
        explanation: "Amazon EMR (Elastic MapReduce) provides managed Hadoop, Spark, Hive, and Presto clusters. It supports Spot Instances for significant cost savings on batch workloads."
      },
      {
        question: "A data team needs a serverless ETL service to transform and move data between data stores and maintain a central metadata catalog. Which service should they use?",
        options: ["A. AWS DataSync", "B. Amazon EMR", "C. AWS Glue", "D. Amazon Kinesis"],
        correct: 2,
        explanation: "AWS Glue is a serverless ETL service with a built-in Data Catalog. It crawls data sources, infers schemas, and provides ETL jobs to transform and move data."
      },
      {
        question: "A company uses Amazon Redshift and wants to query data in S3 without loading it into Redshift. Which feature enables this?",
        options: ["A. Redshift Multi-AZ", "B. Redshift Spectrum", "C. Redshift Serverless", "D. Redshift Enhanced VPC Routing"],
        correct: 1,
        explanation: "Redshift Spectrum extends Redshift queries to data in S3 without loading or moving the data. It runs queries against S3 objects directly using the Redshift SQL interface."
      },
      {
        question: "Which analytics service provides interactive BI dashboards and uses SPICE (Super-fast Parallel In-memory Calculation Engine) for accelerated queries?",
        options: ["A. Amazon Athena", "B. Amazon QuickSight", "C. Amazon Redshift", "D. OpenSearch Dashboards"],
        correct: 1,
        explanation: "Amazon QuickSight is AWS's cloud-native BI service. SPICE is its in-memory engine that accelerates dashboard rendering. It integrates with Redshift, Athena, S3, and other data sources."
      }
    ],
    trueFalse: [
      { statement: "Kinesis Data Firehose requires consumers to write code to read and process the streaming data.", answer: false, explanation: "Firehose is a managed delivery service — it handles buffering, compression, and delivery automatically with no consumer code." },
      { statement: "Amazon Athena charges based on the amount of data scanned per query.", answer: true, explanation: "Athena costs $5 per TB scanned. Using columnar formats (Parquet, ORC) and partitioning dramatically reduces scan size and cost." },
      { statement: "Amazon Redshift is optimised for OLTP workloads with high transaction throughput.", answer: false, explanation: "Redshift is optimised for OLAP (analytics). For OLTP, use RDS or Aurora." },
      { statement: "AWS Glue is a serverless ETL service that includes a centralised Data Catalog.", answer: true, explanation: "Glue is serverless — no infrastructure to manage. Its Data Catalog is used by Athena, EMR, and Redshift Spectrum as a shared metadata store." },
      { statement: "Amazon EMR can use Spot Instances to significantly reduce the cost of big data processing.", answer: true, explanation: "EMR supports Spot Instances for task nodes, often reducing costs by 50-90% compared to On-Demand for batch jobs." },
      { statement: "Redshift Spectrum loads S3 data into Redshift tables before querying.", answer: false, explanation: "Redshift Spectrum queries data directly in S3 without loading or moving it. This extends Redshift's reach to data lake queries." }
    ],
    fillBlank: [
      { sentence: "Amazon ___ is a columnar data warehouse service optimised for OLAP analytics at petabyte scale.", answer: "Redshift", hint: "service name" },
      { sentence: "Kinesis Data ___ delivers streaming data to S3, Redshift, and OpenSearch without requiring consumer code.", answer: "Firehose", hint: "Kinesis type" },
      { sentence: "___ runs serverless SQL queries directly on data stored in S3, charging per TB scanned.", answer: "Athena", hint: "service name" },
      { sentence: "AWS ___ provides serverless ETL jobs and a centralised Data Catalog for data pipelines.", answer: "Glue", hint: "service name" },
      { sentence: "Amazon ___ provides managed Hadoop and Spark clusters that can use Spot Instances to reduce costs.", answer: "EMR", hint: "service acronym" },
      { sentence: "Redshift ___ enables SQL queries against data in S3 without loading it into Redshift.", answer: "Spectrum", hint: "feature name" }
    ]
  },

  'ml': {
    multipleChoice: [
      {
        question: "A developer needs to add facial recognition to an application to verify user identity from photos. Which AWS ML service is MOST appropriate?",
        options: ["A. Amazon Textract", "B. Amazon Rekognition", "C. Amazon Comprehend", "D. Amazon Polly"],
        correct: 1,
        explanation: "Rekognition provides facial analysis, recognition, and comparison capabilities. It can detect faces, compare face similarity, and identify celebrities in images and videos."
      },
      {
        question: "A company wants to convert customer call centre audio recordings to text for analysis. Which AWS service handles this?",
        options: ["A. Amazon Polly", "B. Amazon Lex", "C. Amazon Transcribe", "D. Amazon Comprehend"],
        correct: 2,
        explanation: "Amazon Transcribe is a speech-to-text service. It supports batch and streaming transcription, speaker identification, and PII redaction from transcripts."
      },
      {
        question: "A company wants to add text-to-speech capability to their application to read out order confirmations. Which service should they use?",
        options: ["A. Amazon Transcribe", "B. Amazon Polly", "C. Amazon Translate", "D. Amazon Lex"],
        correct: 1,
        explanation: "Amazon Polly converts text to lifelike speech in multiple languages and voices. It supports SSML for controlling speech output and Neural TTS for higher quality."
      },
      {
        question: "A company needs a fully managed service to build, train, and deploy machine learning models. Which AWS service provides the complete ML lifecycle?",
        options: ["A. Amazon Rekognition", "B. Amazon Forecast", "C. Amazon SageMaker", "D. Amazon Comprehend"],
        correct: 2,
        explanation: "Amazon SageMaker provides a complete ML platform: data labelling, model training, hyperparameter tuning, model hosting, and inference endpoints — all managed."
      },
      {
        question: "A healthcare company needs to extract medical conditions, medications, and dosages from clinical notes in free text. Which service is MOST appropriate?",
        options: ["A. Amazon Textract", "B. Amazon Comprehend Medical", "C. Amazon Kendra", "D. Amazon Rekognition"],
        correct: 1,
        explanation: "Comprehend Medical extracts medical entities (diagnoses, medications, dosages, procedures) from unstructured clinical text using NLP trained on healthcare data."
      },
      {
        question: "A company wants to add an intelligent search engine to their internal knowledge base so employees can ask questions in natural language and get accurate answers. Which service is designed for this?",
        options: ["A. Amazon Comprehend", "B. Amazon Lex", "C. Amazon Kendra", "D. OpenSearch Service"],
        correct: 2,
        explanation: "Amazon Kendra is an intelligent enterprise search service powered by ML. It understands natural language questions and returns specific answers from documents, not just document links."
      },
      {
        question: "An e-commerce company wants to provide personalised product recommendations to each customer in real time. Which AWS service provides this capability?",
        options: ["A. Amazon Forecast", "B. Amazon Personalise", "C. Amazon Comprehend", "D. Amazon SageMaker only"],
        correct: 1,
        explanation: "Amazon Personalise is a managed service that creates real-time, individualised recommendations using the same ML technology as Amazon.com. It requires no ML expertise."
      },
      {
        question: "A company needs to extract structured data (forms, tables) from scanned PDF documents. Which service should they use?",
        options: ["A. Amazon Rekognition", "B. Amazon Comprehend", "C. Amazon Textract", "D. Amazon Transcribe"],
        correct: 2,
        explanation: "Amazon Textract goes beyond OCR to extract structured data including forms (key-value pairs) and tables from scanned documents and images."
      }
    ],
    trueFalse: [
      { statement: "Amazon Polly converts speech to text.", answer: false, explanation: "Polly converts text to speech. Amazon Transcribe converts speech to text." },
      { statement: "Amazon SageMaker provides a complete managed platform for building, training, and deploying ML models.", answer: true, explanation: "SageMaker covers the full ML lifecycle: data preparation, training, evaluation, deployment, and monitoring." },
      { statement: "Amazon Lex uses the same conversational AI technology that powers Amazon Alexa.", answer: true, explanation: "Lex provides the same deep learning capabilities for NLU (Natural Language Understanding) and ASR (Automatic Speech Recognition) that power Alexa." },
      { statement: "Amazon Rekognition can detect objects, scenes, and faces in images and videos.", answer: true, explanation: "Rekognition identifies objects, scenes, activities, text, faces, and celebrities in images and videos." },
      { statement: "Amazon Translate is used for providing personalised recommendations to users.", answer: false, explanation: "Translate provides language translation. Amazon Personalise provides recommendations." },
      { statement: "Amazon Comprehend Medical can extract medical conditions and medications from clinical text.", answer: true, explanation: "Comprehend Medical uses NLP trained on medical data to extract PHI, diagnoses, medications, dosages, and procedures from clinical notes." }
    ],
    fillBlank: [
      { sentence: "Amazon ___ converts text into natural-sounding speech in multiple languages.", answer: "Polly", hint: "service name" },
      { sentence: "Amazon ___ converts speech and audio recordings into text transcripts.", answer: "Transcribe", hint: "service name" },
      { sentence: "Amazon ___ analyses images and videos to detect objects, faces, and scenes.", answer: "Rekognition", hint: "service name" },
      { sentence: "Amazon ___ provides NLP capabilities including sentiment analysis and entity recognition.", answer: "Comprehend", hint: "service name" },
      { sentence: "Amazon ___ is an intelligent enterprise search service that answers natural language questions.", answer: "Kendra", hint: "service name" },
      { sentence: "Amazon ___ enables developers to build conversational chatbots using the same AI as Alexa.", answer: "Lex", hint: "service name" }
    ]
  },

  'other': {
    multipleChoice: [
      {
        question: "A Lambda function is taking 18 minutes to process large files. The invocation fails. What is the issue?",
        options: [
          "A. Lambda ran out of memory",
          "B. Lambda exceeded its maximum timeout of 15 minutes",
          "C. The function needs more vCPUs allocated",
          "D. Lambda cannot process files larger than 1 MB"
        ],
        correct: 1,
        explanation: "Lambda has a maximum execution timeout of 15 minutes. For longer-running workloads, use Step Functions, ECS Fargate, or EC2."
      },
      {
        question: "A company needs to decouple a microservices application. Producer services publish messages and multiple consumer services need to receive every message independently. Which AWS pattern should they use?",
        options: [
          "A. Single SQS queue shared by all consumers",
          "B. SNS topic with SQS queues subscribed to it (fan-out pattern)",
          "C. Kinesis Data Streams with a single consumer",
          "D. SQS FIFO queue with message groups"
        ],
        correct: 1,
        explanation: "The SNS fan-out pattern publishes one message to an SNS topic, which delivers it to multiple SQS queues. Each consumer reads from its own queue independently."
      },
      {
        question: "An SQS Standard queue consumer processes a message and takes 10 minutes. The visibility timeout is set to 5 minutes. What will happen?",
        options: [
          "A. The message is deleted after 5 minutes",
          "B. The message becomes visible again after 5 minutes and another consumer may process it",
          "C. Processing continues uninterrupted regardless of timeout",
          "D. The message is moved to the DLQ after 5 minutes"
        ],
        correct: 1,
        explanation: "If processing exceeds the visibility timeout, the message becomes visible again and another consumer may pick it up, potentially causing duplicate processing. Extend the timeout for long jobs."
      },
      {
        question: "A company wants to serve static content globally with low latency and restrict access to their S3 bucket so only CloudFront can read objects. Which feature achieves this?",
        options: [
          "A. S3 bucket policy with CloudFront IP ranges",
          "B. CloudFront Origin Access Control (OAC)",
          "C. CloudFront signed URLs",
          "D. S3 Transfer Acceleration"
        ],
        correct: 1,
        explanation: "OAC (Origin Access Control) is the modern way to restrict S3 bucket access to CloudFront only. It replaces the older OAI (Origin Access Identity) and supports additional features."
      },
      {
        question: "A global application needs to route users to the lowest-latency AWS region. Users in Europe should go to eu-west-2 and users in the US should go to us-east-1. Which Route 53 routing policy achieves this?",
        options: ["A. Failover routing", "B. Weighted routing", "C. Latency-based routing", "D. Geolocation routing"],
        correct: 2,
        explanation: "Latency-based routing directs users to the region providing the lowest network latency. Geolocation routing routes based on the user's geographic location, not actual latency."
      },
      {
        question: "An AWS Organization needs to prevent all member accounts from creating resources in certain regions. Which feature enforces this?",
        options: [
          "A. IAM Permission Boundaries on all users",
          "B. Service Control Policies (SCPs) at the Organisation level",
          "C. AWS Config rules in each account",
          "D. IAM Policies attached to the Organisation root"
        ],
        correct: 1,
        explanation: "SCPs (Service Control Policies) in AWS Organizations restrict what actions and services are available across member accounts. They override any IAM permissions within those accounts."
      },
      {
        question: "An SQS queue receives messages that consistently fail processing. After 5 failed attempts, where should unprocessable messages be sent?",
        options: ["A. Back to the same SQS queue", "B. S3 for storage", "C. A Dead Letter Queue (DLQ)", "D. SNS for notification"],
        correct: 2,
        explanation: "A Dead Letter Queue (DLQ) captures messages that fail processing after a configured number of attempts. It allows investigation of failures without losing the messages."
      },
      {
        question: "A company uses Route 53 and wants to route 10% of traffic to a new application version for testing while 90% goes to the stable version. Which routing policy should they use?",
        options: ["A. Latency-based routing", "B. Failover routing", "C. Weighted routing", "D. Multivalue routing"],
        correct: 2,
        explanation: "Weighted routing allows you to assign relative weights to record sets. Setting one record to 10 and another to 90 routes approximately 10% and 90% of traffic respectively."
      }
    ],
    trueFalse: [
      { statement: "AWS Lambda has a maximum execution timeout of 15 minutes.", answer: true, explanation: "Lambda's maximum timeout is 15 minutes (900 seconds). For longer processing, use ECS, EC2, or Step Functions." },
      { statement: "SQS Standard queues guarantee exactly-once message delivery.", answer: false, explanation: "SQS Standard queues guarantee at-least-once delivery and best-effort ordering. Use SQS FIFO for exactly-once and ordered delivery." },
      { statement: "CloudFront can serve content from S3 buckets as origins.", answer: true, explanation: "CloudFront integrates with S3 as an origin, caching static content at edge locations worldwide for low-latency delivery." },
      { statement: "Route 53 Alias records can point directly to CloudFront distributions.", answer: true, explanation: "Route 53 Alias records are an AWS extension of DNS that can point to CloudFront distributions, ELBs, S3 websites, and other AWS resources." },
      { statement: "SNS topics can invoke Lambda functions directly when a message is published.", answer: true, explanation: "SNS supports Lambda as a subscription endpoint. Published messages trigger Lambda function invocations directly." },
      { statement: "Service Control Policies (SCPs) in AWS Organizations can grant additional permissions to IAM users.", answer: false, explanation: "SCPs only restrict — they define the maximum permissions available in an account. They cannot grant permissions; IAM policies must do that within the SCP boundaries." }
    ],
    fillBlank: [
      { sentence: "Lambda has a maximum execution timeout of ___ minutes.", answer: "15", hint: "number" },
      { sentence: "SQS ___ queues guarantee message ordering and exactly-once processing.", answer: "FIFO", hint: "queue type" },
      { sentence: "The SNS ___ pattern delivers one published message to multiple SQS queues simultaneously.", answer: "fan-out", hint: "architecture pattern" },
      { sentence: "___ (OAC) is the recommended CloudFront feature for locking down an S3 bucket so it can only be read by CloudFront and not accessed directly from the internet.", answer: "Origin Access Control", hint: "CloudFront security feature" },
      { sentence: "Route 53 ___ routing sends traffic to the endpoint that provides the lowest network latency.", answer: "Latency-based", hint: "routing policy" },
      { sentence: "AWS Organizations ___ restrict which AWS services and actions are available in member accounts.", answer: "SCPs", hint: "policy acronym" }
    ]
  },

  'serverless': {
    multipleChoice: [
      {
        question: "A Lambda function is processing video files and consistently takes 18 minutes. The invocations are failing. What is the root cause?",
        options: ["A. Lambda ran out of /tmp storage", "B. Lambda exceeded its maximum execution timeout of 15 minutes", "C. Lambda needs more vCPU allocated separately", "D. The function is limited to 50 MB zip file size"],
        correct: 1,
        explanation: "Lambda has a hard maximum execution timeout of 15 minutes (900 seconds). For longer-running tasks, use Step Functions, AWS Batch, ECS Fargate, or EC2."
      },
      {
        question: "A company is running Java 11 Lambda functions behind an API Gateway and is experiencing high cold-start latency. They want sub-second startup with no code changes. What feature should they enable?",
        options: ["A. Reserved Concurrency", "B. Lambda Layers", "C. Lambda SnapStart", "D. Provisioned Concurrency"],
        correct: 2,
        explanation: "Lambda SnapStart caches a snapshot of the initialised function memory and disk state, skipping the init phase entirely. It is free for Java 11+ functions and requires no code changes."
      },
      {
        question: "A critical payment Lambda function is being throttled because other functions are consuming the account's 1000 concurrent execution limit. What feature ensures the payment function always has capacity?",
        options: ["A. Provisioned Concurrency on the payment function", "B. Reserved Concurrency on the payment function", "C. Increase the account concurrency limit via the console", "D. Deploy the payment function in a separate AWS Region"],
        correct: 1,
        explanation: "Reserved Concurrency sets a maximum AND guaranteed minimum for a specific function, carving out a portion of the account limit. Provisioned Concurrency pre-warms instances to reduce cold starts."
      },
      {
        question: "A company wants to share a common set of internal Python libraries across all their Lambda functions. What is the correct approach?",
        options: ["A. Bundle the libraries in every function's deployment package", "B. Store the libraries in S3 and download at runtime", "C. Create a Lambda Layer containing the libraries", "D. Use an EFS mount to share the libraries"],
        correct: 2,
        explanation: "Lambda Layers are ZIP archives containing shared code or dependencies. They reduce deployment package size, separate logic from dependencies, and can be shared across functions and accounts."
      },
      {
        question: "You need to trigger different actions based on events occurring in your AWS account, such as sending an SNS alert when an EC2 instance is stopped. Which service is the FASTEST way to respond to these changes?",
        options: ["A. AWS CloudTrail with a Lambda poller", "B. Amazon EventBridge with Event Pattern rules", "C. AWS Config rules with Lambda remediation", "D. CloudWatch Logs subscription filter"],
        correct: 1,
        explanation: "EventBridge is the fastest way to respond to changes in an AWS environment. Nearly all AWS API calls trigger EventBridge events, and Event Pattern rules can route these to targets like Lambda, SNS, or SQS."
      },
      {
        question: "An EventBridge rule needs to start an RDS instance every Monday at 8am and stop it every Friday at 6pm. Which rule type supports this?",
        options: ["A. Event Pattern rule triggered by RDS events", "B. Scheduled rule using Cron-based expressions", "C. Partner Bus rule from the RDS SaaS partner", "D. Custom Bus rule with rate-based expressions"],
        correct: 1,
        explanation: "EventBridge Scheduled rules support both rate-based (e.g., rate(12 hours)) and cron-based expressions (e.g., 0 18 ? * FRI *). Cron-based expressions support precise scheduling like specific days and times."
      },
      {
        question: "A company uses DataDog for monitoring and wants to trigger AWS Lambda functions based on DataDog alert events. Which EventBridge bus type supports this?",
        options: ["A. Default Bus — receives all AWS account events", "B. Custom Bus — for company internal workloads", "C. Partner Bus — receives events from third-party SaaS products", "D. Cross-account Bus — for Organisation-level routing"],
        correct: 2,
        explanation: "EventBridge Partner Bus is designed to receive events from third-party SaaS products like DataDog, Zendesk, and others. The Default Bus handles AWS service events; Custom Bus handles your own workloads."
      },
      {
        question: "An order processing system needs to orchestrate multiple Lambda functions: validate order → charge payment → update inventory → send confirmation. If payment fails, it must retry 3 times then notify via SNS. What service handles this?",
        options: ["A. SQS queue chaining between Lambda functions", "B. EventBridge with multiple rules", "C. AWS Step Functions State Machine", "D. Lambda calling other Lambda functions synchronously"],
        correct: 2,
        explanation: "Step Functions orchestrates serverless workflows with built-in retry logic, error handling, and branching. It visually maps each step as a state in a State Machine and supports human approval gates."
      },
      {
        question: "A web application has users who sign in and need temporary AWS credentials to access an S3 bucket directly from their browser. Which Cognito feature provides those temporary credentials?",
        options: ["A. Cognito User Pools — handles authentication and issues temporary AWS credentials", "B. Cognito Identity Pools — exchanges identity tokens for temporary AWS credentials via STS", "C. Cognito Sync — synchronises user data across devices", "D. Cognito User Pools with SAML federation"],
        correct: 1,
        explanation: "Cognito Identity Pools (Federated Identities) exchange ID tokens (from User Pools, social providers, etc.) for temporary AWS credentials via STS, allowing direct AWS service access from client apps."
      },
      {
        question: "A Lambda function in a private VPC subnet needs to call an external RDS Aurora database and also access the public internet to call a third-party API. What networking configuration is needed?",
        options: [
          "A. Deploy Lambda in a public subnet with a public IP",
          "B. Deploy Lambda in a private subnet with a NAT Gateway for internet access and Security Group rules to allow RDS access",
          "C. Keep Lambda in the default public AWS VPC and use VPC peering to reach RDS",
          "D. Deploy Lambda without a VPC — it can access both internet and RDS by default"
        ],
        correct: 1,
        explanation: "Lambda in a private VPC subnet requires a NAT Gateway in a public subnet for outbound internet access. Security Group rules allow access to RDS. By default Lambda runs in AWS's managed VPC with internet access, but private VPC is needed to access private RDS."
      }
    ],
    trueFalse: [
      { statement: "Lambda SnapStart is available for all Lambda runtimes including Node.js and Go.", answer: false, explanation: "SnapStart is only available for Java 11+, Python 3.12+, and .NET 8+. It caches the initialised function snapshot to skip the init phase." },
      { statement: "By default, Lambda functions run in a public VPC managed by AWS with internet access.", answer: true, explanation: "Lambda runs in AWS's managed public VPC by default. You only configure a custom private VPC when the function needs to access private resources like RDS in a private subnet." },
      { statement: "Lambda Reserved Concurrency prevents a function from being throttled while also limiting it from consuming the entire account concurrency.", answer: true, explanation: "Reserved Concurrency carves out a dedicated portion of the 1000 concurrent execution limit, guaranteeing capacity for a function while capping its maximum." },
      { statement: "Step Functions Standard Workflow supports executions up to 5 minutes in duration.", answer: false, explanation: "Standard Workflow supports executions up to 1 year. Express Workflow (for high-event-rate workloads) is limited to 5 minutes." },
      { statement: "Lambda Layers can be shared across multiple AWS accounts.", answer: true, explanation: "Lambda Layers can be shared publicly or with specific AWS accounts, enabling reuse of common libraries and utilities across teams and accounts." },
      { statement: "EventBridge Partner Bus receives events from third-party SaaS applications like DataDog and Zendesk.", answer: true, explanation: "Partner Bus is specifically designed for receiving events from third-party SaaS partners. Default Bus handles AWS service events; Custom Bus handles your own application events." },
      { statement: "Cognito User Pools are used to provide temporary AWS IAM credentials for accessing AWS services.", answer: false, explanation: "Cognito Identity Pools exchange identity tokens for temporary AWS credentials. User Pools handle user authentication and directory management (sign-up, sign-in, MFA)." },
      { statement: "Lambda functions can be configured as targets for Application Load Balancers (ALBs).", answer: true, explanation: "Lambda functions can be registered as targets in an ALB target group, allowing HTTP(S) requests to invoke Lambda directly without API Gateway." }
    ],
    fillBlank: [
      { sentence: "Lambda ___ cache a snapshot of the initialised function memory and disk state to eliminate cold start latency, and are free for Java 11+.", answer: "SnapStart", hint: "feature name" },
      { sentence: "Lambda ___ are ZIP archives containing shared code or dependencies that multiple Lambda functions can reference.", answer: "Layers", hint: "feature name" },
      { sentence: "EventBridge ___ Bus is used to receive events from third-party SaaS products like DataDog.", answer: "Partner", hint: "bus type" },
      { sentence: "Step Functions ___ Workflow type supports executions up to 1 year and is ideal for long-running auditable workflows.", answer: "Standard", hint: "workflow type" },
      { sentence: "Cognito ___ Pools handle user sign-up, sign-in, and MFA; Cognito ___ Pools provide temporary AWS credentials.", answer: "User / Identity", hint: "two pool types" },
      { sentence: "Lambda ___ Concurrency pre-initialises a set number of function instances to minimise cold start latency.", answer: "Provisioned", hint: "concurrency type" }
    ]
  },

  'messaging': {
    multipleChoice: [
      {
        question: "An SQS consumer polls a message and begins processing it. The visibility timeout is 30 seconds but processing takes 45 seconds. What will happen?",
        options: [
          "A. The message is permanently deleted after 30 seconds",
          "B. The message becomes visible again after 30 seconds and another consumer may pick it up",
          "C. Processing continues uninterrupted until complete",
          "D. The message is moved to the DLQ after timeout expires"
        ],
        correct: 1,
        explanation: "When the visibility timeout expires before the consumer deletes the message, the message becomes visible again for other consumers. This can cause duplicate processing. Consumers should extend the timeout or delete the message when done."
      },
      {
        question: "A financial trading platform requires messages to be processed in exactly the same order they were sent, with no duplicate processing allowed. Which SQS queue type should they use?",
        options: ["A. SQS Standard — highest throughput and best-effort ordering", "B. SQS FIFO — guaranteed ordering and exactly-once delivery", "C. SQS Standard with a DLQ for deduplication", "D. SQS Standard with long polling enabled"],
        correct: 1,
        explanation: "SQS FIFO queues guarantee message ordering using message group IDs and prevent duplicates using message deduplication IDs. Standard queues use best-effort ordering with at-least-once delivery."
      },
      {
        question: "A company wants a single event to simultaneously trigger three separate processing workflows: one for analytics, one for notifications, and one for archiving. Which pattern achieves this?",
        options: [
          "A. Single SQS queue with three consumers sharing messages",
          "B. SNS topic with three SQS queues subscribed to it (fan-out pattern)",
          "C. Three Lambda functions chained sequentially",
          "D. Kinesis Data Stream with three shards"
        ],
        correct: 1,
        explanation: "The SNS fan-out pattern publishes one message to an SNS topic which delivers it to all SQS queue subscribers simultaneously. Each queue feeds an independent consumer workflow."
      },
      {
        question: "SQS short polling returns empty responses when there are no messages, generating unnecessary API calls. What is the recommended alternative?",
        options: ["A. Enable message batching on the queue", "B. Enable long polling with a non-zero WaitTimeSeconds", "C. Reduce the visibility timeout to 0 seconds", "D. Increase the message retention period"],
        correct: 1,
        explanation: "Long polling waits up to 20 seconds for messages before returning an empty response. This reduces the number of empty API responses and lowers costs. Nearly always preferred over short polling."
      },
      {
        question: "Messages in an SQS queue consistently fail processing after multiple retries. The team wants to preserve and analyse these failed messages without losing them. What should they configure?",
        options: [
          "A. Increase the visibility timeout to give more processing time",
          "B. Configure a Dead Letter Queue (DLQ) to capture messages after N failed attempts",
          "C. Enable message timers to delay redelivery",
          "D. Switch from Standard to FIFO queue"
        ],
        correct: 1,
        explanation: "A Dead Letter Queue captures messages that have failed processing after a configured number of attempts (MaxReceiveCount). DLQs allow investigation and reprocessing (Redrive) of failed messages."
      },
      {
        question: "An application needs to ingest and process IoT sensor readings from thousands of devices in real time, with guaranteed message ordering per device. Which Kinesis feature meets this requirement?",
        options: ["A. Kinesis Firehose — near-real-time with buffering", "B. Kinesis Data Streams — real-time with ordering via partition keys", "C. SQS Standard queue — at-least-once with best-effort ordering", "D. SNS topic — push-based immediate delivery"],
        correct: 1,
        explanation: "Kinesis Data Streams provides real-time ingestion with guaranteed ordering within a shard using partition keys and sequence numbers. Data remains in the stream (up to 365 days) and can be replayed."
      },
      {
        question: "A Kinesis Data Stream has 5 consumers. Each consumer needs its own dedicated throughput without impacting others. What feature achieves this?",
        options: ["A. Add more shards to the stream", "B. Enable Enhanced Fan-out to push data to consumers independently", "C. Use Kinesis Firehose in front of each consumer", "D. Deploy one Kinesis stream per consumer"],
        correct: 1,
        explanation: "Enhanced Fan-out transforms Kinesis Data Streams into a push-based model where each registered consumer gets its own dedicated 2 MB/s throughput per shard, with very low latency (~70ms)."
      },
      {
        question: "A data pipeline needs to ingest logs, transform them using Lambda to remove PII, and deliver the results to S3. Processing does not need to be real-time. Which Kinesis service is best suited?",
        options: [
          "A. Kinesis Data Streams — real-time processing",
          "B. Kinesis Firehose — near-real-time with in-flight Lambda transformation",
          "C. Kinesis Video Streams — for data streaming",
          "D. Kinesis Data Analytics — SQL-based analysis"
        ],
        correct: 1,
        explanation: "Kinesis Firehose is fully managed, near-real-time, and natively supports in-flight data transformation via Lambda. It buffers data and delivers to destinations like S3, Redshift, or OpenSearch."
      },
      {
        question: "An existing enterprise application uses JMS messaging protocols and must be migrated to AWS. The team wants to lift-and-shift with minimal changes. Which service should they use?",
        options: ["A. Amazon SQS — replace JMS with SQS SDK", "B. Amazon SNS — topic-based messaging", "C. Amazon MQ — managed message broker supporting JMS, AMQP, MQTT", "D. Kinesis Data Streams — high-throughput messaging"],
        correct: 2,
        explanation: "Amazon MQ supports industry-standard messaging protocols including JMS, AMQP, MQTT, and STOMP via ActiveMQ or RabbitMQ engines. It is designed specifically for migrating existing messaging workloads to AWS."
      },
      {
        question: "A company needs a streaming solution compatible with Apache Kafka that supports larger message sizes than Kinesis and allows topics and partitions. Which AWS service provides this?",
        options: ["A. Kinesis Data Streams", "B. Amazon SQS FIFO", "C. Amazon MSK (Managed Streaming for Apache Kafka)", "D. Amazon MQ with RabbitMQ"],
        correct: 2,
        explanation: "Amazon MSK is a fully managed Apache Kafka service. It supports Kafka's native topics, partitions, consumer groups, and larger message sizes. It is the go-to when Kafka is explicitly required."
      }
    ],
    trueFalse: [
      { statement: "SQS Standard queues guarantee exactly-once message delivery.", answer: false, explanation: "SQS Standard queues guarantee at-least-once delivery with best-effort ordering. Use SQS FIFO for exactly-once delivery and strict ordering." },
      { statement: "If your SQS source queue is a FIFO type, the Dead Letter Queue must also be FIFO.", answer: true, explanation: "DLQ type must match the source queue type. FIFO source queues require FIFO DLQs; Standard source queues require Standard DLQs." },
      { statement: "Kinesis Data Streams data records are deleted once a consumer reads them.", answer: false, explanation: "Data remains in the stream until the retention period expires (default 24 hours, max 365 days). Multiple consumers can independently replay the same records." },
      { statement: "SNS FIFO topics support up to 12 million subscribers per topic.", answer: false, explanation: "SNS FIFO topics support a maximum of 100 subscribers per topic with limited throughput (300 msg/s). Standard SNS topics support up to 12 million subscribers." },
      { statement: "Kinesis Firehose is a real-time streaming service, identical to Kinesis Data Streams.", answer: false, explanation: "Kinesis Data Streams is real-time. Kinesis Firehose is near-real-time because it buffers data before delivery. Firehose is fully managed and serverless; Data Streams requires shard management." },
      { statement: "Amazon MQ is the recommended choice for new cloud-native applications that need a message broker.", answer: false, explanation: "New cloud-native applications should use SQS or SNS. Amazon MQ is intended for migrating existing applications that use protocols like JMS, AMQP, or MQTT." },
      { statement: "SQS long polling can wait up to 20 seconds before returning an empty response.", answer: true, explanation: "Long polling uses a WaitTimeSeconds of 1–20 seconds. It reduces empty responses and API costs compared to short polling (WaitTimeSeconds=0)." },
      { statement: "Kinesis Firehose natively supports in-flight data transformation using Lambda functions.", answer: true, explanation: "Firehose streams can invoke a Lambda function to transform records in-flight (e.g., format conversion, PII removal) before delivering to the destination." }
    ],
    fillBlank: [
      { sentence: "SQS ___ queues guarantee message ordering and exactly-once delivery using message group IDs.", answer: "FIFO", hint: "queue type" },
      { sentence: "Once a message is received from SQS, the ___ timeout hides it from other consumers while it is being processed.", answer: "Visibility", hint: "queue attribute" },
      { sentence: "Kinesis Data Streams are ___; Kinesis Firehose is ___ due to its data buffering.", answer: "real-time / near-real-time", hint: "two delivery types" },
      { sentence: "The SNS ___ pattern delivers a single published message to multiple SQS queues simultaneously.", answer: "fan-out", hint: "architecture pattern" },
      { sentence: "Amazon ___ is used when you need a fully managed Apache Kafka-compatible streaming solution.", answer: "MSK", hint: "service acronym" },
      { sentence: "SQS ___ polling reduces API costs by waiting a configured time before returning empty responses.", answer: "long", hint: "polling type" }
    ]
  },

  'deployment': {
    multipleChoice: [
      {
        question: "A team wants to preview the changes a CloudFormation update will make to a live stack before applying them, to avoid accidental resource replacement. Which feature enables this?",
        options: ["A. CloudFormation Drift Detection", "B. CloudFormation Change Sets", "C. CloudFormation Stack Policy", "D. CloudFormation Termination Protection"],
        correct: 1,
        explanation: "Change Sets generate a preview of all proposed changes (creates, updates, replacements, deletions) before you choose to execute them. Changes are not applied until you explicitly approve the Change Set."
      },
      {
        question: "A platform team needs to deploy the same CloudFormation stack to 12 AWS accounts across 3 regions simultaneously as part of an organisation-wide security baseline. What feature supports this?",
        options: ["A. Nested Stacks with cross-account IAM roles", "B. CloudFormation StackSets with service-managed permissions", "C. CloudFormation Drift Detection across regions", "D. Multiple CloudFormation templates deployed via CodePipeline"],
        correct: 1,
        explanation: "StackSets deploy CloudFormation stacks across multiple accounts and regions in a single operation. Service-managed permissions via AWS Organizations automatically create the required service roles in each target account."
      },
      {
        question: "A company has a critical production CloudFormation stack. Developers have accidentally deleted stacks in the past. What is the FASTEST way to prevent this stack from being deleted?",
        options: ["A. Apply a Stack Policy denying all delete actions", "B. Enable Termination Protection on the stack", "C. Move the stack to a separate AWS account", "D. Use an SCP to deny cloudformation:DeleteStack"],
        correct: 1,
        explanation: "Termination Protection is a simple toggle that prevents any stack from being deleted. It is the fastest way to protect a stack. Stack Policies are more complex and control which resources can be updated."
      },
      {
        question: "A company is migrating a PHP web application to AWS. They want a fully managed PaaS solution that handles EC2, load balancing, auto scaling, and database with minimal operational overhead. What service should they use?",
        options: ["A. AWS CloudFormation — automates infrastructure provisioning", "B. AWS Elastic Beanstalk — managed PaaS for web application deployment", "C. AWS Lambda — serverless compute", "D. Amazon ECS on Fargate — containerised deployment"],
        correct: 1,
        explanation: "Elastic Beanstalk is AWS's PaaS offering. Upload your code and Beanstalk handles provisioning EC2, ALB, ASG, and optionally RDS. Supported runtimes include Java, PHP, Python, Node.js, Ruby, .NET, Go, and Docker."
      },
      {
        question: "An Elastic Beanstalk deployment must update all instances to a new version but cannot tolerate ANY downtime. The update should replace infrastructure rather than in-place update. Which deployment policy achieves this?",
        options: [
          "A. All At Once — fastest but may cause downtime",
          "B. Rolling — updates in batches, some instances may be on old version",
          "C. Immutable — creates a new Auto Scaling Group in parallel, then swaps",
          "D. Traffic Splitting — canary test with partial traffic"
        ],
        correct: 2,
        explanation: "Immutable deployments create a new Auto Scaling Group with the new version alongside the old one. Only when the new group passes health checks does traffic switch. The old ASG is then terminated, avoiding downtime."
      },
      {
        question: "An Elastic Beanstalk application needs to test a new feature by routing 10% of traffic to the new version while 90% continues to use the current version. Which deployment policy supports this?",
        options: ["A. Rolling deployment", "B. Immutable deployment", "C. Traffic Splitting (canary testing)", "D. Blue/Green with URL swapping"],
        correct: 2,
        explanation: "Traffic Splitting (canary testing) routes a configurable percentage of traffic to the new version to test its health while the majority of traffic continues to the stable version."
      },
      {
        question: "A Systems Manager parameter at path /prod/db_password stores a KMS-encrypted database password. A Lambda function needs to read it. What permissions are required?",
        options: [
          "A. ssm:GetParameter on /prod/db_password only",
          "B. ssm:GetParameter on /prod/db_password AND kms:Decrypt on the KMS key",
          "C. ssm:GetParameter and iam:PassRole",
          "D. secretsmanager:GetSecretValue — Parameter Store doesn't support encryption"
        ],
        correct: 1,
        explanation: "SecureString parameters are encrypted with KMS. Reading them requires both ssm:GetParameter (to retrieve the ciphertext) and kms:Decrypt (to decrypt the value). Both permissions must be granted to the caller."
      },
      {
        question: "An organisation wants developers to deploy pre-approved, compliant infrastructure templates from a central catalogue without needing full CloudFormation or IAM admin permissions. Which service provides this?",
        options: ["A. AWS Proton — IaC generation and CI/CD", "B. AWS Service Catalog — share approved resource templates for self-service", "C. AWS CloudFormation StackSets — cross-account deployment", "D. AWS Control Tower Account Factory"],
        correct: 1,
        explanation: "Service Catalog maintains a catalog of pre-approved CloudFormation templates. Developers can deploy approved resources (EC2 configs, RDS setups) without direct CloudFormation or broad IAM access, supporting governance and compliance."
      },
      {
        question: "Systems Manager Patch Manager needs to install security patches on 500 EC2 instances during a maintenance window on Sunday nights without interrupting production hours. Which SSM features handle this?",
        options: [
          "A. Run Command with a CloudWatch schedule",
          "B. Patch Manager with Maintenance Windows defining the Sunday night schedule",
          "C. Automation Documents triggered by EventBridge Cron rule",
          "D. AWS Config rules with auto-remediation"
        ],
        correct: 1,
        explanation: "Patch Manager automates OS and application patching across managed nodes. Maintenance Windows define the schedule for when potentially disruptive maintenance actions (like patching) are allowed to run."
      },
      {
        question: "A developer wants to compare the cost efficiency of AWS Secrets Manager versus Systems Manager Parameter Store for storing database passwords. What are the KEY differences?",
        options: [
          "A. Parameter Store supports auto-rotation; Secrets Manager does not",
          "B. Secrets Manager supports auto-rotation and costs money; Parameter Store standard tier is free with no auto-rotation",
          "C. Both services are identical in cost and features",
          "D. Secrets Manager stores up to 4 KB; Parameter Store stores up to 64 KB"
        ],
        correct: 1,
        explanation: "Secrets Manager supports automatic secret rotation (via Lambda) and is never free. Parameter Store standard tier is free but has no automatic rotation and limits parameters to 4 KB. Use Secrets Manager when auto-rotation is required; Parameter Store when cost matters most."
      }
    ],
    trueFalse: [
      { statement: "The Resources section is the only mandatory section in a CloudFormation template.", answer: true, explanation: "Resources is the only required section. Parameters, Mappings, Conditions, Outputs, and Transform are all optional sections." },
      { statement: "CloudFormation StackSets can deploy stacks across multiple accounts and regions in a single operation.", answer: true, explanation: "StackSets use a delegated admin account and service roles in each target account to deploy stacks across accounts and regions simultaneously." },
      { statement: "Elastic Beanstalk All At Once deployment avoids downtime by updating instances in batches.", answer: false, explanation: "All At Once deploys to all instances simultaneously and may cause downtime. Rolling and Immutable deployments avoid downtime. All At Once is the fastest but least safe option." },
      { statement: "Systems Manager Parameter Store SecureString parameters are encrypted using KMS keys.", answer: true, explanation: "SecureString is the parameter type for sensitive data like passwords. It encrypts values using KMS. Reading SecureString parameters requires both ssm:GetParameter and kms:Decrypt permissions." },
      { statement: "Elastic Beanstalk Single Instance environments include an Elastic Load Balancer.", answer: false, explanation: "Single Instance environments assign an Elastic IP (EIP) directly to one EC2 instance — no ELB. Load Balanced environments include an ELB and ASG and are suitable for production." },
      { statement: "Systems Manager Run Command requires opening SSH port 22 on EC2 instance security groups.", answer: false, explanation: "Run Command operates through the SSM Agent over outbound HTTPS — no inbound SSH port is needed. This makes it a secure way to run commands on instances without exposing SSH." },
      { statement: "CloudFormation Change Sets apply changes immediately when created.", answer: false, explanation: "Change Sets preview proposed changes but do not apply them. You review the Change Set and explicitly choose to execute it, providing a safety layer before changes are made." },
      { statement: "AWS Secrets Manager supports automatic rotation of RDS and Aurora database credentials.", answer: true, explanation: "Secrets Manager uses Lambda functions to automatically rotate credentials for supported services including RDS and Aurora, eliminating manual credential lifecycle management." }
    ],
    fillBlank: [
      { sentence: "CloudFormation ___ preview proposed changes to a stack before they are executed, providing a safety layer.", answer: "Change Sets", hint: "feature name" },
      { sentence: "CloudFormation ___ protect stacks from accidental deletion, and are simpler than Stack Policies.", answer: "Termination Protection", hint: "feature name" },
      { sentence: "Elastic Beanstalk ___ deployment creates a new Auto Scaling Group in parallel and swaps it in once healthy, avoiding downtime.", answer: "Immutable", hint: "deployment policy" },
      { sentence: "Systems Manager ___ securely stores configuration data and secrets in a hierarchical path structure.", answer: "Parameter Store", hint: "SSM feature" },
      { sentence: "Elastic Beanstalk is AWS's ___ (PaaS) offering — upload code and Beanstalk handles EC2, ALB, and ASG.", answer: "Platform as a Service", hint: "service model" },
      { sentence: "AWS ___ lets organisations maintain a catalogue of pre-approved IaC templates for developer self-service.", answer: "Service Catalog", hint: "service name" }
    ]
  }

};

// ─── Merge with extracted flashcards and write output ────────────────────────
console.log('Parsing notes and extracting flashcards...');
const topics = parseNotes('./AWS SAA-C03 Exam.txt');
const flashcardsByTopic = {};
for (const t of topics) {
  flashcardsByTopic[t.id] = { flashcards: extractFlashcards(t), contentHash: t.contentHash, name: t.name };
}

const output = {
  generatedAt: new Date().toISOString(),
  topics: topics.map(t => {
    const q = QUESTIONS[t.id] || { multipleChoice: [], trueFalse: [], fillBlank: [] };
    return {
      id: t.id,
      name: t.name,
      contentHash: t.contentHash,
      flashcards: flashcardsByTopic[t.id]?.flashcards || [],
      multipleChoice: q.multipleChoice || [],
      trueFalse: q.trueFalse || [],
      fillBlank: q.fillBlank || [],
    };
  })
};

writeFileSync('./data/questions.json', JSON.stringify(output, null, 2));

console.log('\n✅ data/questions.json written!');
console.log(`   Topics: ${output.topics.length}`);
output.topics.forEach(t => {
  console.log(`   ${t.name}: ${t.flashcards.length} cards, ${t.multipleChoice.length} MCQ, ${t.trueFalse.length} T/F, ${t.fillBlank.length} fill`);
});
const total = output.topics.reduce((n, t) => n + t.flashcards.length + t.multipleChoice.length + t.trueFalse.length + t.fillBlank.length, 0);
console.log(`\n   Total items: ${total}`);
