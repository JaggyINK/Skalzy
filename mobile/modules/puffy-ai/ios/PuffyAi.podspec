Pod::Spec.new do |s|
  s.name           = 'PuffyAi'
  s.version        = '1.0.0'
  s.summary        = "Réponses de Puffy rédigées sur l'iPhone par le modèle d'Apple (Foundation Models)."
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'Skalzy'
  s.homepage       = 'https://skalzy.app'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  # Framework d'iOS 26 : lien faible pour que l'app démarre aussi sur les iOS plus anciens.
  s.weak_frameworks = 'FoundationModels'

  s.source_files = '**/*.swift'
end
