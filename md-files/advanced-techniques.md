Source: https://civ7community.mintlify.app/community/guides/typescript/howto/advanced-techniques

# Advanced Techniques in Civilization VII TypeScript Modding

## Entity Binding Overview

The documentation describes binding as "the ability to bind related entities together, simplifying the creation of cohesive mod components that work together seamlessly." This feature allows developers to create automatic associations between game elements like units and civilizations without manual reference management.

## Key Capabilities

**Age-Specific Content**: The tools support creating different versions of game elements across time periods using the `actionGroupBundle` parameter. Developers can define antiquity, exploration, and modern variants of the same unit type with progressively enhanced stats.

**Multi-File Organization**: The guide recommends structuring larger projects by separating components into dedicated files (civilizations/, units/, buildings/, modifiers/), then importing them into a central build file. This approach offers "Modularity" and "Reusability" benefits.

**Low-Level Node API**: For advanced control, developers can work directly with XML structures through DatabaseNode, TypeNode, and UnitNode classes rather than using higher-level builders.

## Custom Development

The documentation explains that developers can extend built-in tools by creating custom builder classes that inherit from `BuilderBase`. This enables support for game elements not directly covered by standard builders.

## Performance Strategies

The guide recommends lazy loading components and reusing common properties through template extension rather than duplicating configurations across multiple similar elements.

Note: this page's fetched content was more summarized/paraphrased than the other guides in this set (the source page likely renders interactively). For full code examples and detail, refer to the live page directly: https://civ7community.mintlify.app/community/guides/typescript/howto/advanced-techniques
