/**
 * Test Resume Fixtures for Batch 1 Validation
 * Covers 8 representative resume archetypes and edge cases.
 */

// 1. Simple Student Resume
export const simpleStudentResume = `
Alex Rivera
alex.rivera@university.edu | (555) 234-5678 | San Francisco, CA
linkedin.com/in/alexrivera-dev | github.com/arivera

EDUCATION
University of California, Berkeley - BS in Computer Science (2021 - 2025)
GPA: 3.85
• Coursework: Data Structures, Algorithms, Operating Systems, Computer Architecture

EXPERIENCE
Software Engineering Intern - Campus Tech Solutions (Jun 2024 - Aug 2024)
• Built RESTful API endpoints using Node.js and Express for campus booking application
• Wrote automated unit tests with Jest, increasing test coverage from 62% to 88%

SKILLS
JavaScript, Python, C++, React, Git, SQL
`;

// 2. Professional Resume with Multiple Roles
export const professionalResume = `
Marcus Vance
marcus.vance@techcorp.io | +1 (555) 987-6543 | Austin, TX | linkedin.com/in/marcusvance

SUMMARY
Principal Software Architect with 12+ years of experience leading distributed systems engineering.
Spearheaded enterprise cloud transformations and high-throughput real-time messaging architectures.

EXPERIENCE
Principal Engineer - Enterprise Cloud Systems (Jan 2021 - Present)
Austin, TX
• Architected event-driven microservices infrastructure processing 2.5B daily events
• Mentored 14 senior and staff engineers across 3 distributed global teams
• Reduced AWS infrastructure costs by $450k annually through Kubernetes autoscaling

Senior Lead Developer - Fintech Global Inc (Mar 2017 - Dec 2020)
• Designed transaction processing engine handling $12M daily financial volume
• Cut latency by 45% by migrating legacy stored procedures to Go microservices

EDUCATION
Texas A&M University - Master of Science in Software Engineering (2015 - 2017)
University of Texas at Austin - Bachelor of Science in Computer Science (2011 - 2015)

SKILLS
Go, Java, Python, Kubernetes, Docker, AWS, Kafka, PostgreSQL, Distributed Systems
`;

// 3. Resume with Projects & Technologies
export const resumeWithProjects = `
Devon Kim
devon.kim@gmail.com | (555) 345-6789 | Seattle, WA
github.com/devonkim | devonkim.dev

PROJECTS
Antigravity Visualizer (React, Three.js, WebGL)
3D particle simulation tool rendering 50,000 real-time interactive nodes in the browser.
• Designed custom GLSL fragment shaders for realistic particle lighting effects
• Optimized spatial partition algorithms using Octrees, achieving steady 60 FPS

Distributed Task Queue (Go, Redis, Docker)
Asynchronous task processing engine with persistent retry mechanics and rate limiting.
• Implemented worker pool concurrency handling 10,000 tasks/second
• Built web dashboard for real-time queue health monitoring

EXPERIENCE
Frontend Developer - Creative Web Labs (2022 - Present)
• Developed responsive web applications for Fortune 500 clients

SKILLS
JavaScript, TypeScript, React, Go, WebGL, Docker, Redis
`;

// 4. Resume with Skills Categories
export const resumeWithSkillsCategories = `
Sarah Jenkins
sarah.jenkins@dataworks.com | (555) 456-7890 | Boston, MA

EXPERIENCE
Senior Data Scientist - Analytics Group (2020 - Present)
• Built predictive ML models improving customer churn forecast accuracy by 32%

SKILLS
Languages: Python, R, SQL, Julia, Bash
Frameworks & Libraries: PyTorch, TensorFlow, Scikit-Learn, Pandas, NumPy
Cloud & Big Data: AWS SageMaker, Snowflake, Apache Spark, Databricks
Developer Tools: Docker, Git, CI/CD, Linux

EDUCATION
MIT - BS in Mathematics & Statistics (2016 - 2020)
`;

// 5. Resume with Missing Sections (No summary, no projects, no certs)
export const resumeWithMissingSections = `
Jordan Lee
jordan.lee@workmail.com | (555) 789-0123 | Chicago, IL

EXPERIENCE
Account Executive - SalesCorp (2022 - 2024)
Chicago, IL
• Closed $1.4M in new software contracts exceeding annual quota by 125%
• Prospected 300+ enterprise qualified accounts across the Midwest region

EDUCATION
DePaul University - BA in Communications (2018 - 2022)
`;

// 6. Resume with Unusual Section Names
export const resumeWithUnusualSections = `
Elena Rostova
elena.rostova@design.io | (555) 890-1234 | New York, NY

PERSONAL STATEMENT
Multidisciplinary product designer focusing on accessible consumer interfaces and design systems.

WHERE I'VE BEEN
Lead Product Designer - Studio Modern (2021 - Present)
• Overhauled design system across 4 cross-platform applications
• Spearheaded accessibility audit reaching WCAG 2.1 AAA compliance

TECHNICAL TOOLBOX
Design: Figma, FigJam, Sketch, Principle
Code: HTML, CSS, JavaScript, React, Tailwind CSS

ACCOLADES
• Winner of Awwwards Site of the Day (2023)
• Red Dot Design Award Honorable Mention (2022)
`;

// 7. Resume with Multiple Experiences in Rapid Succession
export const multiExperienceResume = `
David Chen
david.chen@email.com | (555) 111-2222 | San Jose, CA

EXPERIENCE
Software Engineer - Startup Three (2024 - Present)
• Built real-time analytics streaming pipelines using Apache Flink

Software Engineer - Startup Two (2023 - 2024)
• Engineered GraphQL gateways reducing mobile client payload size by 60%

Junior Developer - Startup One (2022 - 2023)
• Developed administrative React components and automated Cypress tests

Engineering Intern - Foundation Corp (2021 - 2022)
• Documented REST APIs and resolved 45+ bug backlog tickets

EDUCATION
San Jose State University - BS Computer Science (2018 - 2022)
`;

// 8. Resume with Duplicate / Repeated Bullets across Roles
export const duplicateBulletsResume = `
Taylor Morgan
taylor.morgan@logistics.net | (555) 333-4444 | Atlanta, GA

EXPERIENCE
Operations Manager - Metro Logistics (2022 - Present)
• Responsible for daily workflow operations and team task assignments
• Managed vendor communications and contract compliance
• Conducted weekly safety inspections and incident reporting

Operations Supervisor - Express Freight (2020 - 2022)
• Responsible for daily workflow operations and team task assignments
• Managed vendor communications and contract compliance
• Streamlined fleet dispatch protocols reducing turnaround time by 18%

EDUCATION
Georgia State University - BBA in Supply Chain Management (2016 - 2020)
`;
