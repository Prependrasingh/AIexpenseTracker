const features = [
  {
    title: 'Smart categorization',
    description: 'Default income and expense groups are created automatically.',
  },
  {
    title: 'Protected API access',
    description: 'Your backend returns a JWT for authorized dashboard requests.',
  },
  {
    title: 'Google ready',
    description: 'Use Google Identity Services with your configured OAuth client ID.',
  },
]

const FeatureStack = () => (
  <div className="feature-stack">
    {features.map((feature) => (
      <div className="feature-card" key={feature.title}>
        <b>{feature.title}</b>
        <p>{feature.description}</p>
      </div>
    ))}
  </div>
)

export default FeatureStack
