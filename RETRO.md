# RETRO.md

## 1. What was the hardest bug you encountered, and how did you find it?

The hardest challenge I encountered during InferSafe's development was connecting the frontend with the backend correctly. I faced this issue multiple times, and initially, I thought I had made a mistake somewhere in my code.

I had created the required API routes, but I had not properly connected some of them to the frontend. As a result, the application was not working as expected. I tried multiple things to resolve the issue, but the problem persisted.

Eventually, I inspected the error message displayed by the application and traced it back to the relevant code. I realised that the issue occurred because the frontend was not triggering the backend functionality correctly. This helped me understand that creating an API route alone does not make a feature functional; it must also be connected properly to the frontend.

I encountered two other challenges as well. First, I exported a function named `getSupabaseClient` but used `getSupabase` in another file. This naming mismatch took additional debugging to identify and resolve. Second, during my research into AI models and their pricing, I initially missed assigning models to quality tiers. I later recognised that this classification was important for making suitable model recommendations.

The biggest lesson from these experiences was to read error messages carefully before changing code and to test the complete frontend-to-backend workflow rather than checking individual files in isolation.

## 2. What decision did you reverse, and what changed your mind?

One of the main areas I revised during development was the ResultsView component. As I implemented new features and added more information, I repeatedly changed the results page to accommodate the evolving requirements.

I also spent considerable time experimenting with the application's overall design, including its layout, visual presentation, and colour scheme. Initially, deciding on the right design direction was confusing, and I needed several revisions before I was satisfied with the result.

Eventually, I settled on a unified results dashboard that brought together cost summaries, savings information, charts, model comparisons, and optimization recommendations. Instead of presenting these features as disconnected pieces of information, I wanted users to understand their workload costs and possible improvements in one place.

This experience taught me that visual presentation is an important part of a product. Even when the underlying functionality works correctly, poor presentation can make information difficult to understand. If I am not satisfied with the results page as its developer, I cannot expect users to be satisfied with it either.

I learned that product development requires continuous evaluation from the user's perspective. A feature should not only work; its output should also be understandable, useful, and presented clearly.

## 3. How did your intake prompt evolve? What input broke the early version, and how did you fix it?

The AI intake feature was designed to convert workload descriptions written in natural English into structured data that the cost optimization engine could process.

The initial problem I encountered with this feature was not an incorrect extraction result. Instead, the feature was not working because I had not properly connected the frontend to the backend API. The application displayed an error message indicating that the AI fetch could not be completed and suggested trying the manual input method.

After investigating the issue, I realised that the problem was related to feature integration rather than necessarily the prompt itself. The frontend was not correctly triggering the backend functionality.

I resolved the integration issue and continued with the intended workflow. The application uses Google Gemini 3.5 Flash-Lite to convert natural-language workload descriptions into structured data.

I do not recall a specific user input that caused the model to extract incorrect values, so I would not claim that I fixed a particular prompt failure.

The main lesson was that an AI feature depends on more than its prompt. The model, API route, frontend connection, and structured output validation must work together. A properly designed prompt is not enough if the surrounding application cannot execute the workflow.

## 4. Which AI coding tools did you use, and what did you not trust them with?

I used three AI tools during InferSafe's development, each for a different purpose.

**Google Gemini 3.5 Flash-Lite** was integrated into the application itself. Its primary responsibility was converting workload descriptions written in natural English into valid structured data.

**GitHub Copilot** helped me with frontend development, particularly designing and creating web pages and components. It helped speed up the implementation process, but I still needed to review the generated code and make changes according to the application's requirements.

**ChatGPT** helped me research the application's architecture and implementation approaches. I used it to understand how different features should be built and how the technical requirements could be addressed.

However, I did not treat AI-generated suggestions as automatically correct. For example, some code involving environment variables was not written correctly and required correction. I also made changes to the ResultsView component independently as the application evolved.

This experience taught me that AI coding tools are useful for accelerating development, but they do not replace understanding the code. Developers must verify generated implementations, understand their dependencies, and make decisions based on the actual requirements of the application.

## 5. Self-assessment: How would you rate yourself?

| Area | Rating | Reasoning |
|---|---:|---|
| Discipline | 10/10 | I worked consistently according to my daily schedule and completed tasks in line with the development plan. |
| Code quality | 10/10 | I used GitHub Copilot to help design components and support implementation. I also reviewed and modified the code when required. |
| Design sense | 9/10 | I invested time in improving the application's visual presentation. However, deciding on the layout, overall design direction, and colour scheme took longer than expected. |
| Problem-solving | 10/10 | I learned techniques I had not previously encountered, understood how unfamiliar features needed to be implemented, and worked through the given technical constraints instead of avoiding them. |
| Product thinking | 9/10 | I understood the product requirements and the intended users. I considered why individual features were important to the product and implemented them to address those requirements. |

Overall, InferSafe helped me develop beyond simply writing code. I gained experience in connecting frontend and backend functionality, working with external services, implementing AI-powered features, and thinking about the product from the user's perspective. I also learned that debugging, design decisions, and verification are essential parts of software development.

My biggest takeaway is that building a product requires a combination of technical understanding, problem-solving, consistency, and awareness of what users actually need.